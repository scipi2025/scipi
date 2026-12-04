"use client";

/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ExternalLink,
  FileText,
  Handshake,
  Link2,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  Upload,
  Video,
} from "lucide-react";
import { AdminHeader } from "@/components/admin/admin-header";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { NativeSelect } from "@/components/ui/native-select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  MAX_FILE_BYTES,
  MAX_VIDEO_BYTES,
  detectMimeType,
  formatBytes,
  formatDuration,
  isHttpUrl,
  isVideoType,
  materialTypeLabel,
  maxUploadBytes,
  resourceContentUrl,
  type PlatformResourceDTO,
  type ResourceKind,
} from "@/lib/platform-format";
import { UploadError, adminRequest, readVideoDuration, uploadPlatformResource } from "@/lib/platform-upload";

const kindLabels: Record<ResourceKind, { tab: string; add: string; one: string; empty: string }> = {
  video: { tab: "Video", add: "Adaugă video", one: "video", empty: "Nu există încă niciun video în platformă." },
  file: { tab: "Fișiere", add: "Adaugă fișier", one: "fișier", empty: "Nu există încă niciun fișier în platformă." },
  partner: {
    tab: "Materiale parteneri",
    add: "Adaugă material",
    one: "material",
    empty: "Nu există încă niciun material de la parteneri.",
  },
};

interface PartnerOption {
  id: string;
  name: string;
  nameEn: string | null;
  logoUrl: string | null;
  isActive: boolean;
}

/* ---------- Error messages (the technical code is always shown under the message) ---------- */

interface DialogError {
  message: string;
  code?: string;
}

const fieldLabels: Record<string, string> = {
  titleRo: "Titlu (română)",
  titleEn: "Titlu (engleză)",
  descriptionRo: "Descriere (română)",
  descriptionEn: "Descriere (engleză)",
  fileName: "Fișier (numele fișierului)",
  mimeType: "Fișier (tipul fișierului)",
  sizeBytes: "Fișier (dimensiunea)",
  durationSeconds: "Durata videoului",
  partnerId: "Partener",
  externalUrl: "Link",
  kind: "Tip",
};

const fieldHints: Record<string, string> = {
  titleRo: "Titlul este obligatoriu (maxim 200 de caractere).",
  titleEn: "Titlul este obligatoriu (maxim 200 de caractere).",
  descriptionRo: "Descrierea poate avea maxim 3000 de caractere.",
  descriptionEn: "Descrierea poate avea maxim 3000 de caractere.",
  mimeType: "La Video se acceptă doar fișiere video: MP4 (recomandat), MOV, M4V, WebM, MKV sau AVI.",
  sizeBytes: `Limita este ${formatBytes(MAX_VIDEO_BYTES)} pentru video și ${formatBytes(MAX_FILE_BYTES)} pentru celelalte fișiere.`,
  partnerId: "Alege un partener din listă (dacă tocmai a fost șters, reîncarcă pagina).",
  externalUrl: "Introdu adresa completă, care începe cu http:// sau https://.",
};

const errorMessages: Record<string, string> = {
  storage_not_configured: "Stocarea Amazon S3 nu este configurată pe server: lipsesc variabilele S3_* în Vercel.",
  unauthorized:
    "Sesiunea de administrator a expirat. Autentifică-te din nou (de preferat într-un tab nou, ca să nu pierzi datele din formular), apoi reîncearcă.",
  storage_error:
    "Stocarea Amazon S3 a refuzat operația. Verifică în Vercel variabilele S3_* (cheile de acces, numele bucketului și regiunea).",
  storage_unreachable:
    "Serverul nu a putut contacta stocarea Amazon S3 (problemă de rețea sau regiune greșită în S3_REGION). Încearcă din nou peste câteva minute; dacă se repetă, verifică în Vercel variabila S3_REGION.",
  s3_403:
    "Stocarea Amazon S3 a refuzat încărcarea (acces interzis). Verifică în Vercel cheile S3 (S3_ACCESS_KEY_ID și S3_SECRET_ACCESS_KEY), apoi încearcă din nou.",
  network:
    "Conexiunea s-a întrerupt sau rețeaua blochează accesul la Amazon S3 (amazonaws.com), de exemplu rețeaua unui spital sau un firewall. Încearcă din nou, eventual de pe altă rețea.",
  server_unreachable: "Serverul nu a putut fi contactat. Verifică conexiunea la internet și încearcă din nou.",
  server_error: "A apărut o eroare pe server. Încearcă din nou; dacă se repetă, trimite codul tehnic de mai jos.",
  upload_incomplete: "Fișierul nu a ajuns complet în stocare. Încearcă din nou.",
  not_uploading: "Încărcarea nu mai este activă pe server (a fost anulată sau ștearsă). Încearcă din nou.",
  not_found: "Elementul nu mai există (a fost șters între timp). Reîncarcă pagina.",
};

function describeError(error: unknown, fallback: string): DialogError {
  if (!(error instanceof UploadError)) {
    return { message: fallback, code: error instanceof Error ? error.message : String(error) };
  }
  const { code, info } = error;
  if (code === "aborted") return { message: "Încărcarea a fost anulată." };

  const technical = [
    info.field ? `${code} (${info.field})` : code,
    info.detail,
    info.status && !code.startsWith("s3_") && !code.startsWith("http_") ? `HTTP ${info.status}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  if (code === "invalid_input") {
    const label = info.field ? fieldLabels[info.field] : undefined;
    const message = label
      ? `Valoare invalidă la „${label}”. ${fieldHints[info.field!] ?? ""}`.trim()
      : "Datele trimise nu sunt valide. Verifică câmpurile formularului.";
    return { message, code: technical };
  }
  if (errorMessages[code]) return { message: errorMessages[code], code: technical };
  if (code.startsWith("s3_")) {
    return {
      message: `Stocarea Amazon S3 a respins o parte din fișier (cod HTTP ${code.slice(3)}). Încearcă din nou; dacă se repetă, trimite codul tehnic de mai jos.`,
      code: technical,
    };
  }
  return { message: fallback, code: technical };
}

/** Checks the picked file before uploading (type for Video, size limit). */
function fileProblem(kind: ResourceKind, file: File, type: string): DialogError | null {
  if (kind === "video" && !isVideoType(type)) {
    return {
      message: "Fișierul ales nu este recunoscut ca video. Alege un fișier MP4 (recomandat), MOV, M4V, WebM, MKV sau AVI.",
      code: `tip detectat: ${type || "necunoscut"}`,
    };
  }
  const limit = maxUploadBytes(kind, type);
  if (file.size > limit) {
    return { message: `Fișierul are ${formatBytes(file.size)} și depășește limita de ${formatBytes(limit)}.` };
  }
  return null;
}

/* ---------- Add / edit dialog ---------- */

interface FormState {
  titleRo: string;
  titleEn: string;
  descriptionRo: string;
  descriptionEn: string;
  published: boolean;
  partnerId: string;
  externalUrl: string;
}

const emptyForm: FormState = {
  titleRo: "",
  titleEn: "",
  descriptionRo: "",
  descriptionEn: "",
  published: true,
  partnerId: "",
  externalUrl: "",
};

function ResourceDialog({
  kind,
  editing,
  open,
  storageConfigured,
  onOpenChange,
  onSaved,
}: {
  kind: ResourceKind;
  editing: PlatformResourceDTO | null;
  open: boolean;
  storageConfigured: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}) {
  const [form, setForm] = useState<FormState>(emptyForm);
  const [source, setSource] = useState<"upload" | "link">("upload");
  const [file, setFile] = useState<File | null>(null);
  const [fileType, setFileType] = useState("");
  const [duration, setDuration] = useState<number | null>(null);
  const [warning, setWarning] = useState("");
  const [error, setError] = useState<DialogError | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [partners, setPartners] = useState<PartnerOption[] | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const uploading = progress !== null;
  const busy = uploading || saving;
  const isPartner = kind === "partner";
  const isLink = editing ? Boolean(editing.externalUrl) : isPartner && source === "link";

  useEffect(() => {
    if (!open) return;
    setForm(
      editing
        ? {
            titleRo: editing.titleRo,
            titleEn: editing.titleEn,
            descriptionRo: editing.descriptionRo ?? "",
            descriptionEn: editing.descriptionEn ?? "",
            published: editing.published,
            partnerId: editing.partnerId ?? "",
            externalUrl: editing.externalUrl ?? "",
          }
        : emptyForm
    );
    setSource(storageConfigured ? "upload" : "link");
    setFile(null);
    setFileType("");
    setDuration(null);
    setWarning("");
    setError(null);
    setProgress(null);
    setSaving(false);
  }, [open, editing, storageConfigured]);

  // Partners for the select; reloaded when the admin comes back from adding one in another tab
  useEffect(() => {
    if (!open || !isPartner) return;
    const load = () =>
      fetch("/api/admin/platform/partners")
        .then((response) => (response.ok ? response.json() : null))
        .then((data) => data && setPartners(data.partners))
        .catch(() => {});
    load();
    window.addEventListener("focus", load);
    return () => window.removeEventListener("focus", load);
  }, [open, isPartner]);

  // Leaving the page would interrupt the upload
  useEffect(() => {
    if (!uploading) return;
    const handler = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [uploading]);

  const pickFile = async (picked: File | null) => {
    // Browsers sometimes report no type (e.g. MKV, or MP4 on some Windows setups): infer it from the extension
    const type = picked ? (detectMimeType(picked.name, picked.type) ?? "") : "";
    setFile(picked);
    setFileType(type);
    setDuration(null);
    setWarning("");
    setError(null);
    if (!picked) return;

    const problem = fileProblem(kind, picked, type);
    if (problem) return setError(problem);

    if (!form.titleRo && !form.titleEn) {
      const base = picked.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim();
      setForm((prev) => ({ ...prev, titleRo: base, titleEn: base }));
    }
    if (isVideoType(type)) {
      const seconds = await readVideoDuration(picked);
      setDuration(seconds);
      if (seconds === null) {
        setWarning("Browserul nu poate citi acest video. Pentru redare sigură pe toate dispozitivele folosește MP4 (H.264).");
      }
    }
  };

  const chooseSource = (next: "upload" | "link") => {
    setSource(next);
    setFile(null);
    setFileType("");
    setDuration(null);
    setWarning("");
    setError(null);
  };

  const update =
    (field: keyof FormState) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
      setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // A material whose partner was deleted can be saved without choosing a new one
    if (isPartner && !form.partnerId && !editing) return setError({ message: "Alege partenerul." });
    if (isLink && !isHttpUrl(form.externalUrl.trim())) {
      return setError({ message: "Introdu un link complet, care începe cu http:// sau https://." });
    }

    const texts = {
      titleRo: form.titleRo,
      titleEn: form.titleEn,
      descriptionRo: form.descriptionRo,
      descriptionEn: form.descriptionEn,
      published: form.published,
    };

    if (editing || isLink) {
      setSaving(true);
      try {
        if (editing) {
          await adminRequest(`/api/admin/platform/resources/${editing.id}`, {
            method: "PATCH",
            body: JSON.stringify({
              ...texts,
              ...(isPartner && form.partnerId && { partnerId: form.partnerId }),
              ...(isLink && { externalUrl: form.externalUrl }),
            }),
          });
        } else {
          await adminRequest("/api/admin/platform/resources", {
            method: "POST",
            body: JSON.stringify({ kind, partnerId: form.partnerId, externalUrl: form.externalUrl, ...texts }),
          });
        }
        onSaved();
        onOpenChange(false);
      } catch (saveError) {
        setError(describeError(saveError, editing ? "Modificările nu au putut fi salvate." : "Materialul nu a putut fi salvat."));
      } finally {
        setSaving(false);
      }
      return;
    }

    if (!file) return setError({ message: "Alege fișierul de încărcat." });
    const problem = fileProblem(kind, file, fileType);
    if (problem) return setError(problem);

    const controller = new AbortController();
    abortRef.current = controller;
    setProgress(0);
    try {
      await uploadPlatformResource(
        file,
        { kind, partnerId: isPartner ? form.partnerId : null, ...texts, durationSeconds: duration },
        setProgress,
        controller.signal
      );
      onSaved();
      onOpenChange(false);
    } catch (uploadError) {
      setError(describeError(uploadError, "Încărcarea a eșuat. Încearcă din nou."));
      setProgress(null);
    } finally {
      abortRef.current = null;
    }
  };

  const close = (next: boolean) => {
    if (!next && uploading) {
      if (!confirm("Anulezi încărcarea?")) return;
      abortRef.current?.abort();
    }
    onOpenChange(next);
  };

  // Extensions too, because some systems don't map .mkv/.avi/.m4v to a video type
  const accept = kind === "video" ? "video/*,.mp4,.m4v,.mov,.webm,.mkv,.avi" : undefined;
  const fileHint =
    kind === "video"
      ? `Recomandat MP4 (H.264); se acceptă și MOV, M4V, WebM, MKV, AVI. Maxim ${formatBytes(MAX_VIDEO_BYTES)}.`
      : kind === "file"
        ? `PDF, prezentări, documente etc. Maxim ${formatBytes(MAX_FILE_BYTES)}.`
        : `PDF, prezentări, documente sau video. Maxim ${formatBytes(MAX_FILE_BYTES)} (video: ${formatBytes(MAX_VIDEO_BYTES)}).`;

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{editing ? `Editează ${kindLabels[kind].one}` : kindLabels[kind].add}</DialogTitle>
          <DialogDescription>
            Titlul și descrierea apar în platformă în limba aleasă de utilizator (română / engleză). Rândurile noi din
            descriere se păstrează.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-4">
          {isPartner && (
            <div className="space-y-2">
              <Label htmlFor="partnerId">Partener *</Label>
              <NativeSelect id="partnerId" value={form.partnerId} onChange={update("partnerId")} disabled={busy}>
                <option value="">{partners ? "Alege partenerul" : "Se încarcă lista..."}</option>
                {partners?.map((partner) => (
                  <option key={partner.id} value={partner.id}>
                    {partner.name}
                    {partner.isActive ? "" : " (inactiv pe site)"}
                  </option>
                ))}
              </NativeSelect>
              <p className="text-xs text-muted-foreground">
                {editing && !editing.partnerId && "Partenerul acestui material a fost șters; materialul apare la „Alți parteneri”. "}
                Partenerul nu este în listă? Adaugă-l în pagina{" "}
                <Link href="/admin/partners" target="_blank" className="font-medium text-primary hover:underline">
                  Parteneri
                </Link>{" "}
                (se deschide într-un tab nou), apoi revino aici.
              </p>
            </div>
          )}

          {isPartner && !editing && (
            <div className="space-y-2">
              <Label>Tip *</Label>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={source === "upload" ? "default" : "outline"}
                  onClick={() => chooseSource("upload")}
                  disabled={busy}
                >
                  <Upload className="mr-1 size-4" />
                  Fișier sau video
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={source === "link" ? "default" : "outline"}
                  onClick={() => chooseSource("link")}
                  disabled={busy}
                >
                  <Link2 className="mr-1 size-4" />
                  Link extern
                </Button>
              </div>
            </div>
          )}

          {/* Keys: the two branches have the same shape, and React must not turn the file input into the URL input */}
          {isLink ? (
            <div key="link" className="space-y-2">
              <Label htmlFor="externalUrl">Link *</Label>
              <Input
                id="externalUrl"
                type="url"
                inputMode="url"
                placeholder="https://..."
                value={form.externalUrl}
                onChange={update("externalUrl")}
                required
                maxLength={2000}
                disabled={busy}
              />
              <p className="text-xs text-muted-foreground">
                Adresa completă (http:// sau https://). Utilizatorii o deschid într-un tab nou.
              </p>
            </div>
          ) : (
            !editing && (
              <div key="upload" className="space-y-2">
                <Label htmlFor="resource-file">Fișier *</Label>
                {storageConfigured ? (
                  <Input
                    id="resource-file"
                    type="file"
                    accept={accept}
                    disabled={uploading}
                    onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
                  />
                ) : (
                  <p className="flex items-start gap-2 rounded-md bg-amber-50 p-2 text-xs text-amber-900">
                    <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                    Stocarea Amazon S3 nu este configurată pe server, deci acum se pot adăuga doar linkuri externe.
                  </p>
                )}
                <p className="text-xs text-muted-foreground">
                  {fileHint}
                  {file &&
                    ` Selectat: ${formatBytes(file.size)}, tip ${fileType || "necunoscut"}${duration ? `, durată ${formatDuration(duration)}` : ""}.`}
                </p>
                {warning && (
                  <p className="flex items-start gap-2 rounded-md bg-amber-50 p-2 text-xs text-amber-900">
                    <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                    {warning}
                  </p>
                )}
              </div>
            )
          )}

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="titleRo">Titlu (română) *</Label>
              <Input id="titleRo" value={form.titleRo} onChange={update("titleRo")} required maxLength={200} disabled={busy} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="titleEn">Titlu (engleză) *</Label>
              <Input id="titleEn" value={form.titleEn} onChange={update("titleEn")} required maxLength={200} disabled={busy} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="descriptionRo">Descriere (română)</Label>
              <Textarea id="descriptionRo" rows={5} value={form.descriptionRo} onChange={update("descriptionRo")} maxLength={3000} disabled={busy} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="descriptionEn">Descriere (engleză)</Label>
              <Textarea id="descriptionEn" rows={5} value={form.descriptionEn} onChange={update("descriptionEn")} maxLength={3000} disabled={busy} />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Checkbox
              id="published"
              checked={form.published}
              onCheckedChange={(checked) => setForm((prev) => ({ ...prev, published: checked === true }))}
              disabled={busy}
            />
            <Label htmlFor="published" className="font-normal">
              Publicat (vizibil utilizatorilor aprobați)
            </Label>
          </div>

          {uploading && (
            <div className="space-y-1">
              <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                <div className="h-full bg-primary transition-[width]" style={{ width: `${Math.round(progress * 100)}%` }} />
              </div>
              <p className="text-xs text-muted-foreground">
                Se încarcă… {Math.round(progress * 100)}%. Nu închide pagina până la final.
              </p>
            </div>
          )}

          {error && (
            <div className="rounded-md bg-red-50 p-3 text-sm text-red-800">
              <p>{error.message}</p>
              {error.code && <p className="mt-1 break-all font-mono text-xs text-red-700/80">Cod tehnic: {error.code}</p>}
            </div>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => close(false)}>
              {uploading ? "Anulează încărcarea" : "Renunță"}
            </Button>
            <Button type="submit" disabled={busy || (!editing && !isLink && !file)}>
              {busy ? (
                <Loader2 className="mr-1 size-4 animate-spin" />
              ) : editing ? null : isLink ? (
                <Plus className="mr-1 size-4" />
              ) : (
                <Upload className="mr-1 size-4" />
              )}
              {editing ? "Salvează" : isLink ? "Adaugă" : "Încarcă"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* ---------- Page ---------- */

export default function AdminPlatformContentPage() {
  const [kind, setKind] = useState<ResourceKind>("video");
  const [resources, setResources] = useState<PlatformResourceDTO[]>([]);
  const [counts, setCounts] = useState<Record<ResourceKind, number>>({ video: 0, file: 0, partner: 0 });
  const [storageConfigured, setStorageConfigured] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<PlatformResourceDTO | null>(null);

  const fetchResources = useCallback(async () => {
    try {
      const response = await fetch(`/api/admin/platform/resources?kind=${kind}`);
      if (response.ok) {
        const data = await response.json();
        setResources(data.resources);
        setCounts(data.counts);
        setStorageConfigured(data.storageConfigured);
      }
    } finally {
      setIsLoading(false);
    }
  }, [kind]);

  useEffect(() => {
    setIsLoading(true);
    fetchResources();
  }, [fetchResources]);

  const openCreate = () => {
    setEditing(null);
    setDialogOpen(true);
  };

  const openEdit = (resource: PlatformResourceDTO) => {
    setEditing(resource);
    setDialogOpen(true);
  };

  const togglePublished = async (resource: PlatformResourceDTO) => {
    setBusyId(resource.id);
    await fetch(`/api/admin/platform/resources/${resource.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ published: !resource.published }),
    });
    await fetchResources();
    setBusyId(null);
  };

  const isPartnerTab = kind === "partner";

  // Partner materials are listed grouped by partner, as users see them: they move only within their partner
  const canMove = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= resources.length) return false;
    return !isPartnerTab || resources[target].partnerId === resources[index].partnerId;
  };

  const move = async (index: number, direction: -1 | 1) => {
    if (!canMove(index, direction)) return;
    const target = index + direction;
    const reordered = [...resources];
    [reordered[index], reordered[target]] = [reordered[target], reordered[index]];
    setResources(reordered);
    await fetch("/api/admin/platform/resources/reorder", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: reordered.map((r) => r.id) }),
    });
  };

  const remove = async (resource: PlatformResourceDTO) => {
    const question = resource.externalUrl
      ? `Ștergi definitiv „${resource.titleRo}”?`
      : `Ștergi definitiv „${resource.titleRo}”? Fișierul va fi șters și din stocare.`;
    if (!confirm(question)) return;
    setBusyId(resource.id);
    await fetch(`/api/admin/platform/resources/${resource.id}`, { method: "DELETE" });
    await fetchResources();
    setBusyId(null);
  };

  const Icon = kind === "video" ? Video : kind === "file" ? FileText : Handshake;

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <AdminHeader title="Conținut platformă e-learning" />

      <div className="flex-1 overflow-auto p-6 space-y-4">
        <p className="text-sm text-muted-foreground">
          Videoclipurile, fișierele și materialele partenerilor de aici apar în platforma e-learning a utilizatorilor
          aprobați, în secțiunile
          <span className="font-medium text-foreground"> Video</span>,
          <span className="font-medium text-foreground"> Fișiere</span> și
          <span className="font-medium text-foreground"> Materiale parteneri</span>. Fișierele sunt private: se deschid
          doar prin linkuri temporare, după autentificare.
        </p>

        {!storageConfigured && (
          <div className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            Stocarea Amazon S3 nu este configurată pe server (variabilele S3_*), deci nu se pot încărca fișiere încă.
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            {(Object.keys(kindLabels) as ResourceKind[]).map((value) => (
              <Button key={value} size="sm" variant={kind === value ? "default" : "outline"} onClick={() => setKind(value)}>
                {kindLabels[value].tab}
                <span className={`ml-1 rounded-full px-2 text-xs ${kind === value ? "bg-white/20" : "bg-muted"}`}>
                  {counts[value] ?? 0}
                </span>
              </Button>
            ))}
          </div>
          <Button size="sm" onClick={openCreate} disabled={!storageConfigured && !isPartnerTab}>
            <Plus className="mr-1 size-4" />
            {kindLabels[kind].add}
          </Button>
        </div>

        <Card>
          <CardContent className="pt-6">
            {isLoading ? (
              <div className="flex justify-center py-8">
                <Loader2 className="size-8 animate-spin text-muted-foreground" />
              </div>
            ) : resources.length === 0 ? (
              <div className="py-10 text-center text-muted-foreground">
                <Icon className="mx-auto mb-2 size-8 opacity-40" />
                {kindLabels[kind].empty}
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-20">Ordine</TableHead>
                    <TableHead>Titlu (RO / EN)</TableHead>
                    {isPartnerTab && <TableHead className="hidden md:table-cell">Partener</TableHead>}
                    <TableHead className="hidden lg:table-cell">{isPartnerTab ? "Tip / fișier" : "Fișier"}</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Acțiuni</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {resources.map((resource, index) => {
                    const busy = busyId === resource.id;
                    const ready = resource.status === "ready";
                    return (
                      <TableRow key={resource.id}>
                        <TableCell>
                          <div className="flex">
                            <Button variant="ghost" size="icon" className="size-7" disabled={!canMove(index, -1)} onClick={() => move(index, -1)} aria-label="Mută mai sus">
                              <ArrowUp className="size-4" />
                            </Button>
                            <Button variant="ghost" size="icon" className="size-7" disabled={!canMove(index, 1)} onClick={() => move(index, 1)} aria-label="Mută mai jos">
                              <ArrowDown className="size-4" />
                            </Button>
                          </div>
                        </TableCell>
                        <TableCell className="max-w-md whitespace-normal">
                          <div className="font-medium">{resource.titleRo}</div>
                          <div className="text-sm text-muted-foreground">{resource.titleEn}</div>
                        </TableCell>
                        {isPartnerTab && (
                          <TableCell className="hidden md:table-cell max-w-[14rem] whitespace-normal">
                            {resource.partner ? (
                              <div className="flex items-center gap-2">
                                {resource.partner.logoUrl ? (
                                  <img src={resource.partner.logoUrl} alt="" className="size-8 shrink-0 rounded object-contain" />
                                ) : (
                                  <span className="flex size-8 shrink-0 items-center justify-center rounded bg-muted">
                                    <Handshake className="size-4 text-muted-foreground" />
                                  </span>
                                )}
                                <span className="text-sm font-medium">{resource.partner.name}</span>
                              </div>
                            ) : (
                              <span className="text-sm text-amber-700">Partener șters</span>
                            )}
                          </TableCell>
                        )}
                        <TableCell className="hidden lg:table-cell max-w-xs whitespace-normal text-sm">
                          {isPartnerTab ? (
                            <div className="flex min-w-0 items-center gap-2">
                              <Badge variant="outline">{materialTypeLabel(resource)}</Badge>
                              <span className="truncate">{resource.fileName}</span>
                            </div>
                          ) : (
                            <div className="truncate">{resource.fileName}</div>
                          )}
                          {!resource.externalUrl && (
                            <div className="text-xs text-muted-foreground">
                              {formatBytes(resource.sizeBytes)}
                              {resource.durationSeconds ? ` · ${formatDuration(resource.durationSeconds)}` : ""}
                            </div>
                          )}
                        </TableCell>
                        <TableCell>
                          {!ready ? (
                            <Badge variant="outline" className="border-amber-300 bg-amber-50 text-amber-800">
                              Încărcare neterminată
                            </Badge>
                          ) : resource.published ? (
                            <Badge className="bg-green-600">Publicat</Badge>
                          ) : (
                            <Badge variant="secondary">Ascuns</Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            {ready && (
                              <>
                                <Button variant="outline" size="sm" onClick={() => togglePublished(resource)} disabled={busy}>
                                  {resource.published ? "Ascunde" : "Publică"}
                                </Button>
                                <Button variant="ghost" size="sm" asChild aria-label="Deschide">
                                  <a
                                    href={resource.externalUrl ?? resourceContentUrl(resource.id)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                  >
                                    <ExternalLink className="size-4" />
                                  </a>
                                </Button>
                                <Button variant="ghost" size="sm" onClick={() => openEdit(resource)} disabled={busy} aria-label="Editează">
                                  <Pencil className="size-4" />
                                </Button>
                              </>
                            )}
                            <Button variant="ghost" size="sm" onClick={() => remove(resource)} disabled={busy} aria-label="Șterge">
                              <Trash2 className="size-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      <ResourceDialog
        kind={kind}
        editing={editing}
        open={dialogOpen}
        storageConfigured={storageConfigured}
        onOpenChange={setDialogOpen}
        onSaved={fetchResources}
      />
    </div>
  );
}
