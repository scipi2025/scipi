"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminHeader } from "@/components/admin/admin-header";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { CheckCircle2, XCircle, Trash2, Loader2, Undo2, IdCard } from "lucide-react";
import { cn } from "@/lib/utils";
import { countryName } from "@/lib/countries";
import { specialtyLabel } from "@/lib/medical-specialties";
import { MEMBER_TYPES, memberTypeLabel, membershipState } from "@/lib/membership";

type PlatformUser = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  institution: string | null;
  country: string | null;
  specialty: string | null;
  specialtyOther: string | null;
  healthProfessional: boolean;
  termsAcceptedAt: string | null;
  isMember: boolean;
  memberType: string | null;
  memberUntil: string | null;
  newsletter: boolean;
  gdprConsent: boolean;
  status: "pending" | "approved" | "rejected";
  reviewedAt: string | null;
  reviewedBy: string | null;
  lastLoginAt: string | null;
  createdAt: string;
};

type StatusFilter = "pending" | "approved" | "rejected" | "members" | "all";

const filters: { value: StatusFilter; label: string }[] = [
  { value: "pending", label: "În așteptare" },
  { value: "approved", label: "Aprobați" },
  { value: "rejected", label: "Respinși" },
  { value: "members", label: "Membri SCIPI" },
  { value: "all", label: "Toți" },
];

const formatDate = (value: string | null) =>
  value ? new Date(value).toLocaleString("ro-RO", { dateStyle: "short", timeStyle: "short" }) : "—";

// memberUntil is a calendar day stored at UTC midnight
const formatDay = (value: string | null) =>
  value ? new Date(value).toLocaleDateString("ro-RO", { timeZone: "UTC" }) : "—";

function StatusBadge({ status }: { status: PlatformUser["status"] }) {
  switch (status) {
    case "pending":
      return <Badge variant="outline" className="border-amber-300 bg-amber-50 text-amber-800">În așteptare</Badge>;
    case "approved":
      return <Badge className="bg-green-600">Aprobat</Badge>;
    case "rejected":
      return <Badge variant="destructive">Respins</Badge>;
  }
}

function MemberBadge({ user }: { user: PlatformUser }) {
  const state = membershipState(user);
  if (state === "none") return <span className="text-sm text-muted-foreground">Non-membru</span>;
  return (
    <div className="flex flex-col gap-1">
      <Badge
        variant={state === "active" ? "default" : "outline"}
        className={state === "active" ? "bg-primary" : "border-red-300 text-red-700"}
      >
        {memberTypeLabel(user.memberType, "ro")}
        {state === "expired" && " · expirat"}
      </Badge>
      {user.memberUntil && <span className="text-xs text-muted-foreground">până la {formatDay(user.memberUntil)}</span>}
    </div>
  );
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[150px_1fr] gap-2 py-1.5 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="break-words">{children || "—"}</span>
    </div>
  );
}

function UserDetailsDialog({
  user,
  onClose,
  onSaved,
}: {
  user: PlatformUser | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [isMember, setIsMember] = useState(false);
  const [memberType, setMemberType] = useState<string>(MEMBER_TYPES[0].value);
  const [memberUntil, setMemberUntil] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;
    setIsMember(user.isMember);
    setMemberType(user.memberType ?? MEMBER_TYPES[0].value);
    setMemberUntil(user.memberUntil ? user.memberUntil.slice(0, 10) : "");
    setError("");
  }, [user]);

  const save = async () => {
    if (!user) return;
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: user.id,
          isMember,
          memberType: isMember ? memberType : null,
          memberUntil: isMember && memberUntil ? memberUntil : null,
        }),
      });
      if (!response.ok) throw new Error();
      onSaved();
      onClose();
    } catch {
      setError("Statutul de membru nu a putut fi salvat.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={!!user} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-xl max-h-[90vh] overflow-y-auto">
        {user && (
          <>
            <DialogHeader>
              <DialogTitle>
                {user.firstName} {user.lastName}
              </DialogTitle>
              <DialogDescription>{user.email}</DialogDescription>
            </DialogHeader>

            <div className="divide-y">
              <Detail label="Țara">{countryName(user.country, "ro")}</Detail>
              <Detail label="Instituție">{user.institution}</Detail>
              <Detail label="Specialitate">{specialtyLabel(user.specialty, user.specialtyOther, "ro")}</Detail>
              <Detail label="Telefon">{user.phone}</Detail>
              <Detail label="Profesionist sănătate">{user.healthProfessional ? "Da, declarat la înscriere" : "Nedeclarat"}</Detail>
              <Detail label="Termeni acceptați">{user.termsAcceptedAt ? formatDate(user.termsAcceptedAt) : user.gdprConsent ? "Da" : "—"}</Detail>
              <Detail label="Newsletter">{user.newsletter ? "Abonat" : "Neabonat"}</Detail>
              <Detail label="Cont">
                <span className="inline-flex flex-wrap items-center gap-2">
                  <StatusBadge status={user.status} />
                  {user.reviewedBy && (
                    <span className="text-xs text-muted-foreground">
                      de {user.reviewedBy}, {formatDate(user.reviewedAt)}
                    </span>
                  )}
                </span>
              </Detail>
              <Detail label="Înregistrat">{formatDate(user.createdAt)}</Detail>
              <Detail label="Ultima conectare">{formatDate(user.lastLoginAt)}</Detail>
            </div>

            <div className="space-y-3 rounded-md border p-4">
              <div className="flex items-center gap-2">
                <Checkbox id="isMember" checked={isMember} onCheckedChange={(checked) => setIsMember(checked === true)} />
                <Label htmlFor="isMember" className="font-medium">
                  Membru SCIPI
                </Label>
              </div>
              {isMember && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="memberType">Tip membru</Label>
                    <NativeSelect id="memberType" value={memberType} onChange={(e) => setMemberType(e.target.value)}>
                      {MEMBER_TYPES.map((type) => (
                        <option key={type.value} value={type.value}>
                          {type.ro}
                        </option>
                      ))}
                    </NativeSelect>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="memberUntil">Valabil până la</Label>
                    <Input id="memberUntil" type="date" value={memberUntil} onChange={(e) => setMemberUntil(e.target.value)} />
                  </div>
                </div>
              )}
              <p className="text-xs text-muted-foreground">
                Utilizatorul vede în platformă tipul de membru și data de valabilitate. Fără dată, statutul nu expiră.
              </p>
              {error && <p className="text-sm text-red-700">{error}</p>}
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={onClose}>
                Închide
              </Button>
              <Button onClick={save} disabled={saving}>
                {saving && <Loader2 className="mr-1 size-4 animate-spin" />}
                Salvează statutul de membru
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

export default function AdminUsersPage() {
  const [filter, setFilter] = useState<StatusFilter>("pending");
  const [users, setUsers] = useState<PlatformUser[]>([]);
  const [counts, setCounts] = useState<Record<StatusFilter, number>>({
    pending: 0,
    approved: 0,
    rejected: 0,
    members: 0,
    all: 0,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [selected, setSelected] = useState<PlatformUser | null>(null);

  const fetchUsers = useCallback(async () => {
    try {
      const response = await fetch(`/api/users?status=${filter}`);
      if (response.ok) {
        const data = await response.json();
        setUsers(data.users);
        setCounts(data.counts);
      }
    } catch (error) {
      console.error("Error fetching users:", error);
    } finally {
      setIsLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    setIsLoading(true);
    fetchUsers();
  }, [fetchUsers]);

  const updateStatus = async (id: string, status: PlatformUser["status"]) => {
    setBusyId(id);
    try {
      const response = await fetch("/api/users", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status }),
      });
      if (response.ok) await fetchUsers();
    } catch (error) {
      console.error("Error updating user:", error);
    } finally {
      setBusyId(null);
    }
  };

  const deleteUser = async (user: PlatformUser) => {
    if (!confirm(`Sigur ștergeți contul lui ${user.firstName} ${user.lastName}? Acțiunea nu poate fi anulată.`)) return;
    setBusyId(user.id);
    try {
      const response = await fetch(`/api/users?id=${user.id}`, { method: "DELETE" });
      if (response.ok) await fetchUsers();
    } catch (error) {
      console.error("Error deleting user:", error);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <AdminHeader title="Utilizatori Platformă" />

      <div className="flex-1 overflow-auto p-6 space-y-4">
        <p className="text-sm text-muted-foreground">
          Utilizatorii care își creează cont pe site apar aici „În așteptare”. După aprobare pot intra în platformă.
          Respingerea sau revocarea le închide imediat accesul. Din <span className="font-medium text-foreground">Detalii</span>{" "}
          vezi datele complete și setezi statutul de membru SCIPI.
        </p>

        <div className="flex flex-wrap gap-2">
          {filters.map((item) => (
            <Button
              key={item.value}
              variant={filter === item.value ? "default" : "outline"}
              size="sm"
              onClick={() => setFilter(item.value)}
            >
              {item.label}
              <span
                className={cn(
                  "ml-1 rounded-full px-2 text-xs",
                  filter === item.value ? "bg-white/20" : "bg-muted",
                  item.value === "pending" && counts.pending > 0 && filter !== "pending" && "bg-amber-100 text-amber-900"
                )}
              >
                {counts[item.value] ?? 0}
              </span>
            </Button>
          ))}
        </div>

        <Card>
          <CardContent className="pt-6">
            {isLoading ? (
              <div className="flex justify-center py-8">
                <Loader2 className="size-8 animate-spin text-muted-foreground" />
              </div>
            ) : users.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                {filter === "pending" ? "Nu există cereri de cont în așteptare" : "Nu există utilizatori în această categorie"}
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Utilizator</TableHead>
                    <TableHead className="hidden 2xl:table-cell">Instituție / specialitate</TableHead>
                    <TableHead className="hidden 2xl:table-cell">Țara</TableHead>
                    <TableHead className="hidden xl:table-cell">Înregistrat</TableHead>
                    <TableHead>Cont</TableHead>
                    <TableHead>Membru SCIPI</TableHead>
                    <TableHead className="text-right">Acțiuni</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {users.map((user) => {
                    const busy = busyId === user.id;
                    return (
                      <TableRow key={user.id}>
                        <TableCell>
                          <div className="font-medium">
                            {user.firstName} {user.lastName}
                          </div>
                          <div className="text-sm text-muted-foreground">{user.email}</div>
                          {user.institution && (
                            <div className="text-xs text-muted-foreground 2xl:hidden">{user.institution}</div>
                          )}
                        </TableCell>
                        <TableCell className="hidden 2xl:table-cell max-w-xs whitespace-normal">
                          <div className="text-sm">{user.institution || "—"}</div>
                          <div className="text-xs text-muted-foreground">
                            {specialtyLabel(user.specialty, user.specialtyOther, "ro")}
                          </div>
                        </TableCell>
                        <TableCell className="hidden 2xl:table-cell">{countryName(user.country, "ro") || "—"}</TableCell>
                        <TableCell className="hidden xl:table-cell">{formatDate(user.createdAt)}</TableCell>
                        <TableCell>
                          <StatusBadge status={user.status} />
                        </TableCell>
                        <TableCell>
                          <MemberBadge user={user} />
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            {user.status !== "approved" && (
                              <Button
                                size="sm"
                                className="bg-green-600 hover:bg-green-700"
                                onClick={() => updateStatus(user.id, "approved")}
                                disabled={busy}
                              >
                                <CheckCircle2 className="mr-1 size-4" />
                                Aprobă
                              </Button>
                            )}
                            {user.status === "pending" && (
                              <Button
                                size="sm"
                                variant="destructive"
                                onClick={() => updateStatus(user.id, "rejected")}
                                disabled={busy}
                              >
                                <XCircle className="mr-1 size-4" />
                                Respinge
                              </Button>
                            )}
                            {user.status === "approved" && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => updateStatus(user.id, "rejected")}
                                disabled={busy}
                              >
                                <Undo2 className="mr-1 size-4" />
                                Revocă accesul
                              </Button>
                            )}
                            <Button size="sm" variant="outline" onClick={() => setSelected(user)} disabled={busy}>
                              <IdCard className="mr-1 size-4" />
                              Detalii
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => deleteUser(user)}
                              disabled={busy}
                              aria-label="Șterge contul"
                            >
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

      <UserDetailsDialog user={selected} onClose={() => setSelected(null)} onSaved={fetchUsers} />
    </div>
  );
}
