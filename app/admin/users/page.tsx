"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminHeader } from "@/components/admin/admin-header";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { CheckCircle2, XCircle, Trash2, Loader2, Undo2 } from "lucide-react";
import { cn } from "@/lib/utils";

type PlatformUser = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  institution: string | null;
  status: "pending" | "approved" | "rejected";
  reviewedAt: string | null;
  reviewedBy: string | null;
  lastLoginAt: string | null;
  createdAt: string;
};

type StatusFilter = "pending" | "approved" | "rejected" | "all";

const filters: { value: StatusFilter; label: string }[] = [
  { value: "pending", label: "În așteptare" },
  { value: "approved", label: "Aprobați" },
  { value: "rejected", label: "Respinși" },
  { value: "all", label: "Toți" },
];

const formatDate = (value: string | null) =>
  value
    ? new Date(value).toLocaleString("ro-RO", { dateStyle: "short", timeStyle: "short" })
    : "—";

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

export default function AdminUsersPage() {
  const [filter, setFilter] = useState<StatusFilter>("pending");
  const [users, setUsers] = useState<PlatformUser[]>([]);
  const [counts, setCounts] = useState<Record<StatusFilter, number>>({ pending: 0, approved: 0, rejected: 0, all: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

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
          Utilizatorii care își creează cont pe site apar aici „În așteptare”. După aprobare pot intra în cont și văd meniul
          <span className="font-medium text-foreground"> Platformă</span>. Respingerea sau revocarea le închide imediat accesul.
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
                    <TableHead>Nume</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead className="hidden lg:table-cell">Instituție</TableHead>
                    <TableHead className="hidden 2xl:table-cell">Telefon</TableHead>
                    <TableHead>Înregistrat</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="hidden 2xl:table-cell">Ultima conectare</TableHead>
                    <TableHead className="text-right">Acțiuni</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {users.map((user) => {
                    const busy = busyId === user.id;
                    return (
                      <TableRow key={user.id}>
                        <TableCell className="font-medium">
                          {user.firstName} {user.lastName}
                        </TableCell>
                        <TableCell>{user.email}</TableCell>
                        <TableCell className="hidden lg:table-cell">{user.institution || "—"}</TableCell>
                        <TableCell className="hidden 2xl:table-cell">{user.phone || "—"}</TableCell>
                        <TableCell>{formatDate(user.createdAt)}</TableCell>
                        <TableCell>
                          <div className="flex flex-col gap-1">
                            <StatusBadge status={user.status} />
                            {user.reviewedBy && (
                              <span className="text-xs text-muted-foreground">
                                de {user.reviewedBy}, {formatDate(user.reviewedAt)}
                              </span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="hidden 2xl:table-cell">{formatDate(user.lastLoginAt)}</TableCell>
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
    </div>
  );
}
