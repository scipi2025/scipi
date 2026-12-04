"use client";

import { detectMimeType, type PlatformResourceDTO, type ResourceKind } from "./platform-format";

export interface UploadMeta {
  kind: ResourceKind;
  partnerId: string | null; // partner materials only
  titleRo: string;
  titleEn: string;
  descriptionRo: string;
  descriptionEn: string;
  published: boolean;
  durationSeconds: number | null;
}

const CONCURRENCY = 3;
const RETRIES = 4;
const URL_BATCH = 12;

/**
 * A failed admin request or upload. `code` is the technical code shown to the admin:
 * an API error (invalid_input, storage_error...), "unauthorized" (HTTP 401), s3_<HTTP status> for a part
 * S3 refused, "network" when S3 could not be reached, "server_unreachable" when our API could not be reached.
 */
export class UploadError extends Error {
  constructor(
    public code: string,
    public info: { status?: number; field?: string; detail?: string } = {}
  ) {
    super(code);
  }
}

// Errors that retrying a part won't fix
const FATAL = new Set(["unauthorized", "not_uploading", "storage_not_configured", "aborted"]);

/** JSON request to the admin platform API; failures become UploadError codes the admin dialog can explain. */
export async function adminRequest<T>(url: string, init: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      headers: { "Content-Type": "application/json", ...(init.headers || {}) },
    });
  } catch {
    throw new UploadError(init.signal?.aborted ? "aborted" : "server_unreachable");
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const code = response.status === 401 ? "unauthorized" : data.error || `http_${response.status}`;
    throw new UploadError(code, { status: response.status, field: data.field, detail: data.detail });
  }
  return data as T;
}

function putPart(url: string, body: Blob, onProgress: (loaded: number) => void, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.upload.onprogress = (event) => onProgress(event.loaded);
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) return resolve();
      // S3 explains refusals in an XML body, e.g. <Code>SignatureDoesNotMatch</Code>
      const s3Code = /<Code>([^<]+)<\/Code>/.exec(xhr.responseText || "")?.[1];
      reject(new UploadError(`s3_${xhr.status}`, { status: xhr.status, detail: s3Code }));
    };
    // No response at all: connection dropped, network blocking amazonaws.com, or CORS
    xhr.onerror = () => reject(new UploadError("network"));
    xhr.onabort = () => reject(new UploadError("aborted"));
    signal.addEventListener("abort", () => xhr.abort(), { once: true });
    xhr.send(body);
  });
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Reads a video's duration in the browser (null if the format can't be decoded here). */
export function readVideoDuration(file: File): Promise<number | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    const done = (value: number | null) => {
      URL.revokeObjectURL(url);
      resolve(value);
    };
    const timer = setTimeout(() => done(null), 15000);
    video.preload = "metadata";
    video.onloadedmetadata = () => {
      clearTimeout(timer);
      done(Number.isFinite(video.duration) ? Math.round(video.duration) : null);
    };
    video.onerror = () => {
      clearTimeout(timer);
      done(null);
    };
    video.src = url;
  });
}

/**
 * Uploads a file straight to S3 in parts (the server only hands out presigned part URLs),
 * then asks the server to assemble it. Cleans up the half-created record on failure or cancel.
 */
export async function uploadPlatformResource(
  file: File,
  meta: UploadMeta,
  onProgress: (fraction: number) => void,
  signal: AbortSignal
): Promise<PlatformResourceDTO> {
  const { resource, partSize, partCount } = await adminRequest<{
    resource: PlatformResourceDTO;
    partSize: number;
    partCount: number;
  }>("/api/admin/platform/resources", {
    method: "POST",
    body: JSON.stringify({
      ...meta,
      fileName: file.name,
      mimeType: detectMimeType(file.name, file.type),
      sizeBytes: file.size,
    }),
    signal,
  });

  // Stops every part still in flight when the admin cancels or one part fails for good
  const stop = new AbortController();
  signal.addEventListener("abort", () => stop.abort(), { once: true });

  const loadedPerPart = new Map<number, number>();
  const report = () => {
    if (stop.signal.aborted) return;
    let loaded = 0;
    loadedPerPart.forEach((value) => (loaded += value));
    onProgress(Math.min(loaded / file.size, 0.999));
  };

  try {
    const pending = Array.from({ length: partCount }, (_, i) => i + 1);
    const urls = new Map<number, string>();

    const urlFor = async (partNumber: number, refresh = false) => {
      if (!urls.has(partNumber) || refresh) {
        const batch = refresh ? [partNumber] : pending.filter((n) => n >= partNumber && !urls.has(n)).slice(0, URL_BATCH);
        const data = await adminRequest<{ urls: { partNumber: number; url: string }[] }>(
          `/api/admin/platform/resources/${resource.id}/parts`,
          { method: "POST", body: JSON.stringify({ partNumbers: batch.length ? batch : [partNumber] }), signal: stop.signal }
        );
        for (const item of data.urls) urls.set(item.partNumber, item.url);
      }
      return urls.get(partNumber)!;
    };

    let next = 0;
    const worker = async () => {
      while (next < pending.length) {
        const partNumber = pending[next++];
        const start = (partNumber - 1) * partSize;
        const blob = file.slice(start, Math.min(start + partSize, file.size));

        for (let attempt = 1; ; attempt++) {
          if (stop.signal.aborted) throw new UploadError("aborted");
          try {
            const url = await urlFor(partNumber, attempt > 1);
            await putPart(url, blob, (loaded) => {
              loadedPerPart.set(partNumber, loaded);
              report();
            }, stop.signal);
            loadedPerPart.set(partNumber, blob.size);
            report();
            break;
          } catch (error) {
            const fatal = error instanceof UploadError && FATAL.has(error.code);
            if (stop.signal.aborted || fatal || attempt >= RETRIES) throw error;
            loadedPerPart.set(partNumber, 0);
            await wait(1000 * attempt * attempt);
          }
        }
      }
    };

    await Promise.all(Array.from({ length: Math.min(CONCURRENCY, partCount) }, worker));

    const done = await adminRequest<{ resource: PlatformResourceDTO }>(
      `/api/admin/platform/resources/${resource.id}/complete`,
      { method: "POST", body: "{}", signal }
    );
    onProgress(1);
    return done.resource;
  } catch (error) {
    stop.abort();
    // Remove the unfinished record and S3 upload so nothing half-uploaded is left behind
    await fetch(`/api/admin/platform/resources/${resource.id}`, { method: "DELETE" }).catch(() => {});
    throw signal.aborted ? new UploadError("aborted") : error;
  }
}
