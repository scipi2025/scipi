"use client";

import { useState } from "react";
import { CheckCircle2, Eye, EyeOff, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

// Same rules as PUT /api/admin/account/password
const MIN_LENGTH = 10;
const MAX_LENGTH = 200;

const errorMessages: Record<string, string> = {
  wrong_password: "Parola actuală este incorectă.",
  password_short: `Parola nouă trebuie să aibă minim ${MIN_LENGTH} caractere.`,
  password_same: "Parola nouă trebuie să fie diferită de cea actuală.",
  password_mismatch: "Parola nouă și confirmarea nu coincid.",
  invalid_input: "Completează toate câmpurile.",
  unauthorized: "Sesiunea a expirat. Autentifică-te din nou, apoi reîncearcă.",
  server_error: "A apărut o eroare. Încearcă din nou.",
};

type Field = "current" | "next" | "confirm";

function PasswordField({
  id,
  label,
  value,
  onChange,
  autoComplete,
  visible,
  onToggleVisible,
  disabled,
  hint,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: string;
  visible: boolean;
  onToggleVisible: () => void;
  disabled: boolean;
  hint?: string;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input
          id={id}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          maxLength={MAX_LENGTH}
          required
          disabled={disabled}
          aria-describedby={hint ? `${id}-hint` : undefined}
          className="pr-10"
        />
        <button
          type="button"
          onClick={onToggleVisible}
          disabled={disabled}
          aria-label={visible ? "Ascunde parola" : "Arată parola"}
          aria-pressed={visible}
          className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-md text-muted-foreground hover:text-foreground disabled:pointer-events-none disabled:opacity-50"
        >
          {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      </div>
      {hint && (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
    </div>
  );
}

/** Mounted only while the dialog is open, so every opening starts with empty fields. */
function ChangePasswordForm({
  email,
  busy,
  setBusy,
  onClose,
}: {
  email: string;
  busy: boolean;
  setBusy: (busy: boolean) => void;
  onClose: () => void;
}) {
  const [form, setForm] = useState<Record<Field, string>>({ current: "", next: "", confirm: "" });
  const [visible, setVisible] = useState<Record<Field, boolean>>({ current: false, next: false, confirm: false });
  const [error, setError] = useState("");
  const [done, setDone] = useState<{ otherSessionsEnded: number } | null>(null);

  const update = (field: Field) => (value: string) => setForm((prev) => ({ ...prev, [field]: value }));
  const toggle = (field: Field) => () => setVisible((prev) => ({ ...prev, [field]: !prev[field] }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!form.current || !form.next || !form.confirm) return setError(errorMessages.invalid_input);
    if (form.next.length < MIN_LENGTH) return setError(errorMessages.password_short);
    if (form.next === form.current) return setError(errorMessages.password_same);
    if (form.next !== form.confirm) return setError(errorMessages.password_mismatch);

    setBusy(true);
    try {
      const response = await fetch("/api/admin/account/password", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword: form.current, newPassword: form.next }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const code = response.status === 401 ? "unauthorized" : data.error;
        return setError(errorMessages[code] ?? errorMessages.server_error);
      }
      setForm({ current: "", next: "", confirm: "" });
      setDone({ otherSessionsEnded: typeof data.otherSessionsEnded === "number" ? data.otherSessionsEnded : 0 });
    } catch {
      setError(errorMessages.server_error);
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <>
        <div className="flex gap-3 rounded-md bg-green-50 p-4 text-sm text-green-800" role="status">
          <CheckCircle2 className="mt-0.5 size-5 shrink-0" />
          <div className="space-y-1">
            <p className="font-medium">Parola a fost schimbată.</p>
            {done.otherSessionsEnded > 0 && (
              <p>Sesiunile deschise pe alte dispozitive sau în alte browsere au fost închise.</p>
            )}
            <p>La următoarea autentificare folosește parola nouă.</p>
          </div>
        </div>
        <DialogFooter>
          <Button type="button" onClick={onClose}>
            Închide
          </Button>
        </DialogFooter>
      </>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {/* Lets password managers update the saved password of this account */}
      <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />
      <PasswordField
        id="admin-current-password"
        label="Parola actuală"
        value={form.current}
        onChange={update("current")}
        autoComplete="current-password"
        visible={visible.current}
        onToggleVisible={toggle("current")}
        disabled={busy}
      />
      <PasswordField
        id="admin-new-password"
        label="Parola nouă"
        value={form.next}
        onChange={update("next")}
        autoComplete="new-password"
        visible={visible.next}
        onToggleVisible={toggle("next")}
        disabled={busy}
        hint={`Minim ${MIN_LENGTH} caractere, diferită de parola actuală.`}
      />
      <PasswordField
        id="admin-confirm-password"
        label="Confirmă parola nouă"
        value={form.confirm}
        onChange={update("confirm")}
        autoComplete="new-password"
        visible={visible.confirm}
        onToggleVisible={toggle("confirm")}
        disabled={busy}
      />

      {error && (
        <p className="rounded-md bg-red-50 p-3 text-sm text-red-800" role="alert">
          {error}
        </p>
      )}

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose} disabled={busy}>
          Renunță
        </Button>
        <Button type="submit" disabled={busy}>
          {busy && <Loader2 className="mr-1 size-4 animate-spin" />}
          {busy ? "Se salvează..." : "Schimbă parola"}
        </Button>
      </DialogFooter>
    </form>
  );
}

/** "Schimbă parola" dialog for the logged-in admin (opened from the admin sidebar footer). */
export function ChangePasswordDialog({
  email,
  open,
  onOpenChange,
}: {
  email: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [busy, setBusy] = useState(false);
  // Don't close while the request is running: the password may change after the dialog is gone
  const handleOpenChange = (next: boolean) => {
    if (!busy) onOpenChange(next);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md" showCloseButton={!busy}>
        <DialogHeader>
          <DialogTitle>Schimbă parola</DialogTitle>
          <DialogDescription>
            Cont: {email}. După schimbare, sesiunile deschise pe alte dispozitive sau în alte browsere se
            închid; aici rămâi conectat.
          </DialogDescription>
        </DialogHeader>
        <ChangePasswordForm email={email} busy={busy} setBusy={setBusy} onClose={() => handleOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}
