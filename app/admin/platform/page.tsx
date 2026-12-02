"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ExternalLink,
  FileText,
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
  MAX_UPLOAD_BYTES,
  formatBytes,
  formatDuration,
  resourceContentUrl,
  type PlatformResourceDTO,
  type ResourceKind,
} from "@/lib/platform-format";
import { UploadError, readVideoDuration, uploadPlatformResource } from "@/lib/platform-upload";

const kindLabels: Record<ResourceKind, { tab: string; add: string; one: string }> = {
  video: { tab: "Video", add: "Adaugă video", one: "video" },
  file: { tab: "Fișiere", add: "Adaugă fișier", one: "fișier" },
};

const uploadErrors: Record<string, string> = {
  storage_not_configured: "Stocarea S3 nu este configurată pe server.",
  invalid_input: "Verifică titlurile și tipul fișierului (pentru video: MP4, WebM sau MOV).",
  upload_incomplete: "Fișierul nu a ajuns complet în S3. Încearcă din nou.",
  network: "Conexiunea s-a întrerupt. Încearcă din nou.",
  aborted: "Încărcarea a fost anulată.",
};

const uploadErrorMessage = (error: unknown) =>
  (error instanceof UploadError && uploadErrors[error.code]) ||
  `Încărcarea a eșuat${error instanceof UploadError ? ` (${error.code})` : ""}. Încearcă din nou.`;

interface FormState {
  titleRo: string;
  titleEn: string;
  descriptionRo: string;
  descriptionEn: string;
  published: boolean;
}

const emptyForm: FormState = { titleRo: "", titleEn: "", descriptionRo: "", descriptionEn: "", published: true };

function ResourceDialog({
  kind,
  editing,
  open,
  onOpenChange,
  onSaved,
}: {
  kind: ResourceKind;
  editing: PlatformResourceDTO | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}) {
  const [form, setForm] = useState<FormState>(emptyForm);
  const [file, setFile] = useState<File | null>(null);
  const [duration, setDuration] = useState<number | null>(null);
  const [warning, setWarning] = useState("");
  const [error, setError] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const uploading = progress !== null;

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
          }
        : emptyForm
    );
    setFile(null);
    setDuration(null);
    setWarning("");
    setError("");
    setProgress(null);
    setSaving(false);
  }, [open, editing]);

  // Leaving the page would interrupt the upload
  useEffect(() => {
    if (!uploading) return;
    const handler = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [uploading]);

  const pickFile = async (picked: File | null) => {
    setFile(picked);
    setDuration(null);
    setWarning("");
    setError("");
    if (!picked) return;
    if (picked.size > MAX_UPLOAD_BYTES[kind]) {
      setError(`Fișierul depășește limita de ${formatBytes(MAX_UPLOAD_BYTES[kind])}.`);
      return;
    }
    if (!form.titleRo && !form.titleEn) {
      const base = picked.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim();
      setForm((prev) => ({ ...prev, titleRo: base, titleEn: base }));
    }
    if (kind === "video") {
      const seconds = await readVideoDuration(picked);
      setDuration(seconds);
      if (seconds === null) {
        setWarning("Browserul nu poate citi acest video. Pentru redare sigură pe toate dispozitivele folosește MP4 (H.264).");
      }
    }
  };

  const update = (field: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (editing) {
      setSaving(true);
      try {
        const response = await fetch(`/api/admin/platform/resources/${editing.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(form),
        });
        if (!response.ok) throw new Error();
        onSaved();
        onOpenChange(false);
      } catch {
        setError("Modificările nu au putut fi salvate.");
      } finally {
        setSaving(false);
      }
      return;
    }

    if (!file) return setError("Alege fișierul de încărcat.");
    if (file.size > MAX_UPLOAD_BYTES[kind]) return;

    const controller = new AbortController();
    abortRef.current = controller;
    setProgress(0);
    try {
      await uploadPlatformResource(
        file,
        { kind, ...form, durationSeconds: duration },
        setProgress,
        controller.signal
      );
      onSaved();
      onOpenChange(false);
    } catch (uploadError) {
      setError(uploadErrorMessage(uploadError));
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

  const accept = kind === "video" ? "video/mp4,video/webm,video/quicktime" : undefined;

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{editing ? `Editează ${kindLabels[kind].one}` : kindLabels[kind].add}</DialogTitle>
          <DialogDescription>
            Titlul și descrierea apar în platformă în limba aleasă de utilizator (română / engleză).
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-4">
          {!editing && (
            <div className="space-y-2">
              <Label htmlFor="resource-file">Fișier *</Label>
              <Input
                id="resource-file"
                type="file"
                accept={accept}
                disabled={uploading}
                onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
              />
              <p className="text-xs text-muted-foreground">
                {kind === "video"
                  ? `Recomandat MP4 (H.264). Maxim ${formatBytes(MAX_UPLOAD_BYTES.video)}.`
                  : `PDF, prezentări, documente etc. Maxim ${formatBytes(MAX_UPLOAD_BYTES.file)}.`}
                {file && ` Selectat: ${formatBytes(file.size)}${duration ? `, durată ${formatDuration(duration)}` : ""}.`}
              </p>
              {warning && (
                <p className="flex items-start gap-2 rounded-md bg-amber-50 p-2 text-xs text-amber-900">
                  <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                  {warning}
                </p>
              )}
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="titleRo">Titlu (română) *</Label>
              <Input id="titleRo" value={form.titleRo} onChange={update("titleRo")} required maxLength={200} disabled={uploading} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="titleEn">Titlu (engleză) *</Label>
              <Input id="titleEn" value={form.titleEn} onChange={update("titleEn")} required maxLength={200} disabled={uploading} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="descriptionRo">Descriere (română)</Label>
              <Textarea id="descriptionRo" rows={4} value={form.descriptionRo} onChange={update("descriptionRo")} maxLength={3000} disabled={uploading} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="descriptionEn">Descriere (engleză)</Label>
              <Textarea id="descriptionEn" rows={4} value={form.descriptionEn} onChange={update("descriptionEn")} maxLength={3000} disabled={uploading} />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Checkbox
              id="published"
              checked={form.published}
              onCheckedChange={(checked) => setForm((prev) => ({ ...prev, published: checked === true }))}
              disabled={uploading}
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

          {error && <p className="rounded-md bg-red-50 p-3 text-sm text-red-800">{error}</p>}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => close(false)}>
              {uploading ? "Anulează încărcarea" : "Renunță"}
            </Button>
            <Button type="submit" disabled={uploading || saving || (!editing && !file)}>
              {uploading || saving ? <Loader2 className="mr-1 size-4 animate-spin" /> : editing ? null : <Upload className="mr-1 size-4" />}
              {editing ? "Salvează" : "Încarcă"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function AdminPlatformContentPage() {
  const [kind, setKind] = useState<ResourceKind>("video");
  const [resources, setResources] = useState<PlatformResourceDTO[]>([]);
  const [counts, setCounts] = useState<Record<ResourceKind, number>>({ video: 0, file: 0 });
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

  const move = async (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= resources.length) return;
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
    if (!confirm(`Ștergi definitiv „${resource.titleRo}”? Fișierul va fi șters și din stocare.`)) return;
    setBusyId(resource.id);
    await fetch(`/api/admin/platform/resources/${resource.id}`, { method: "DELETE" });
    await fetchResources();
    setBusyId(null);
  };

  const Icon = kind === "video" ? Video : FileText;

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <AdminHeader title="Conținut Platformă" />

      <div className="flex-1 overflow-auto p-6 space-y-4">
        <p className="text-sm text-muted-foreground">
          Videoclipurile și fișierele de aici apar în platforma utilizatorilor aprobați, în secțiunile
          <span className="font-medium text-foreground"> Video</span> și
          <span className="font-medium text-foreground"> Fișiere</span>. Fișierele sunt private: se deschid doar prin
          linkuri temporare, după autentificare.
        </p>

        {!storageConfigured && (
          <div className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            Stocarea Amazon S3 nu este configurată pe server (variabilele S3_*), deci nu se pot încărca fișiere încă.
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-2">
            {(Object.keys(kindLabels) as ResourceKind[]).map((value) => (
              <Button key={value} size="sm" variant={kind === value ? "default" : "outline"} onClick={() => setKind(value)}>
                {kindLabels[value].tab}
                <span className={`ml-1 rounded-full px-2 text-xs ${kind === value ? "bg-white/20" : "bg-muted"}`}>
                  {counts[value] ?? 0}
                </span>
              </Button>
            ))}
          </div>
          <Button size="sm" onClick={openCreate} disabled={!storageConfigured}>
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
                Nu există încă niciun {kindLabels[kind].one} în platformă.
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-20">Ordine</TableHead>
                    <TableHead>Titlu (RO / EN)</TableHead>
                    <TableHead className="hidden lg:table-cell">Fișier</TableHead>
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
                            <Button variant="ghost" size="icon" className="size-7" disabled={index === 0} onClick={() => move(index, -1)} aria-label="Mută mai sus">
                              <ArrowUp className="size-4" />
                            </Button>
                            <Button variant="ghost" size="icon" className="size-7" disabled={index === resources.length - 1} onClick={() => move(index, 1)} aria-label="Mută mai jos">
                              <ArrowDown className="size-4" />
                            </Button>
                          </div>
                        </TableCell>
                        <TableCell className="max-w-md whitespace-normal">
                          <div className="font-medium">{resource.titleRo}</div>
                          <div className="text-sm text-muted-foreground">{resource.titleEn}</div>
                        </TableCell>
                        <TableCell className="hidden lg:table-cell max-w-xs whitespace-normal text-sm">
                          <div className="truncate">{resource.fileName}</div>
                          <div className="text-xs text-muted-foreground">
                            {formatBytes(resource.sizeBytes)}
                            {resource.durationSeconds ? ` · ${formatDuration(resource.durationSeconds)}` : ""}
                          </div>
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
                                  <a href={resourceContentUrl(resource.id)} target="_blank" rel="noreferrer">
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
        onOpenChange={setDialogOpen}
        onSaved={fetchResources}
      />
    </div>
  );
}
