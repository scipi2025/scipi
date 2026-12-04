import {
  AbortMultipartUploadCommand,
  CompleteMultipartUploadCommand,
  CreateMultipartUploadCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListPartsCommand,
  S3Client,
  UploadPartCommand,
  type CompletedPart,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

/**
 * Private S3 storage for platform videos, files and uploaded partner materials.
 * Uploads go straight from the admin's browser to S3 (multipart, presigned parts),
 * so large videos never pass through the Next.js server. Viewers get short-lived
 * presigned GET URLs, which support HTTP Range (seeking) natively.
 *
 * Env: S3_BUCKET, S3_REGION, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY
 *      S3_ENDPOINT (optional, for S3-compatible storage such as a local MinIO)
 * Values are trimmed: a space or line break pasted into Vercel would otherwise break every signature.
 */
const env = (name: string) => process.env[name]?.trim() || undefined;
const bucket = env('S3_BUCKET');
const region = env('S3_REGION');
const accessKeyId = env('S3_ACCESS_KEY_ID');
const secretAccessKey = env('S3_SECRET_ACCESS_KEY');
const endpoint = env('S3_ENDPOINT');

export function isStorageConfigured() {
  return Boolean(bucket && region && accessKeyId && secretAccessKey);
}

/**
 * A failed S3 call, for the admin's error message (detail is shown as the technical code):
 * - storage_error: S3 answered with a refusal; detail is the AWS error name (e.g. AccessDenied, InvalidAccessKeyId,
 *   SignatureDoesNotMatch, NoSuchBucket, PermanentRedirect for a wrong region)
 * - storage_unreachable: S3 never answered; detail is the network code (e.g. ENOTFOUND for a mistyped S3_REGION,
 *   ECONNREFUSED, ECONNRESET)
 * Null for errors that did not come from an S3 call. The SDK adds $metadata to network errors too (attempt count),
 * but only an answer from S3 has an HTTP status.
 */
export function s3Failure(error: unknown): { error: 'storage_error' | 'storage_unreachable'; detail: string } | null {
  if (!error || typeof error !== 'object' || !('$metadata' in error)) return null;
  const { name, code, $metadata } = error as { name?: unknown; code?: unknown; $metadata?: { httpStatusCode?: number } };
  const errorName = typeof name === 'string' ? name : 'Error';
  if ($metadata?.httpStatusCode === undefined) {
    return { error: 'storage_unreachable', detail: typeof code === 'string' ? code : errorName };
  }
  return { error: 'storage_error', detail: errorName };
}

let client: S3Client | null = null;

function s3() {
  if (!isStorageConfigured()) throw new Error('S3 storage is not configured (S3_* env vars missing)');
  client ??= new S3Client({
    region,
    endpoint,
    forcePathStyle: Boolean(endpoint),
    credentials: { accessKeyId: accessKeyId!, secretAccessKey: secretAccessKey! },
    // Without this the SDK adds checksum params to presigned part URLs that a browser PUT can't satisfy
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',
  });
  return client;
}

const MiB = 1024 * 1024;
const MAX_PARTS = 10_000;

/** 16 MiB parts, larger only for very big files so we stay under S3's 10,000-part limit. */
export function partSizeFor(sizeBytes: number) {
  return Math.max(16 * MiB, Math.ceil(sizeBytes / (MAX_PARTS - 100) / MiB) * MiB);
}

/** ASCII-only, URL-safe version of a file name, used inside the S3 key. */
export function safeFileName(name: string) {
  const cleaned = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return (cleaned || 'file').slice(-120);
}

export async function createMultipartUpload(key: string, contentType: string) {
  const result = await s3().send(
    new CreateMultipartUploadCommand({ Bucket: bucket, Key: key, ContentType: contentType })
  );
  if (!result.UploadId) throw new Error('S3 did not return an upload id');
  return result.UploadId;
}

export function presignUploadPart(key: string, uploadId: string, partNumber: number) {
  return getSignedUrl(
    s3(),
    new UploadPartCommand({ Bucket: bucket, Key: key, UploadId: uploadId, PartNumber: partNumber }),
    { expiresIn: 60 * 60 }
  );
}

/** Completes the upload from the parts S3 has received (so the browser doesn't need to read ETags). */
export async function completeMultipartUpload(key: string, uploadId: string) {
  const parts: CompletedPart[] = [];
  let marker: string | undefined;
  do {
    const page = await s3().send(
      new ListPartsCommand({ Bucket: bucket, Key: key, UploadId: uploadId, PartNumberMarker: marker })
    );
    for (const part of page.Parts ?? []) parts.push({ PartNumber: part.PartNumber, ETag: part.ETag });
    marker = page.IsTruncated ? page.NextPartNumberMarker : undefined;
  } while (marker);

  parts.sort((a, b) => (a.PartNumber ?? 0) - (b.PartNumber ?? 0));
  await s3().send(
    new CompleteMultipartUploadCommand({
      Bucket: bucket,
      Key: key,
      UploadId: uploadId,
      MultipartUpload: { Parts: parts },
    })
  );
  return parts.length;
}

export async function abortMultipartUpload(key: string, uploadId: string) {
  await s3().send(new AbortMultipartUploadCommand({ Bucket: bucket, Key: key, UploadId: uploadId }));
}

export async function objectSize(key: string) {
  const head = await s3().send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
  return head.ContentLength ?? 0;
}

export async function deleteObject(key: string) {
  await s3().send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
}

function contentDisposition(type: 'inline' | 'attachment', fileName: string) {
  const ascii = fileName.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x20-\x7e]|["\\]/g, '_');
  return `${type}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(fileName)}`;
}

/** Short-lived link to view (inline) or download (attachment) a private object. */
export function presignDownload(
  key: string,
  options: { fileName: string; contentType: string; download?: boolean; expiresIn?: number }
) {
  return getSignedUrl(
    s3(),
    new GetObjectCommand({
      Bucket: bucket,
      Key: key,
      ResponseContentType: options.contentType,
      ResponseContentDisposition: contentDisposition(options.download ? 'attachment' : 'inline', options.fileName),
    }),
    { expiresIn: options.expiresIn ?? 6 * 60 * 60 }
  );
}
