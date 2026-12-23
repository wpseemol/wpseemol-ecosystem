import { useEffect, useState, type FormEvent } from "react";
import { Ban, CheckCircle2, MoreHorizontal, Search, Shield, ShieldOff } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { formatNumber, timeAgo } from "@/lib/format";
import { useConfirm } from "@/components/ConfirmDialog";
import { ErrorNote, PageHeader } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input, NativeSelect } from "@/components/ui/input";
import { Avatar, Skeleton } from "@/components/ui/misc";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

type AdminUser = {
  id: string;
  email: string;
  name: string | null;
  username: string | null;
  image?: string | null;
  role: "user" | "admin";
  disabledAt: string | null;
  createdAt: string;
  postCount: number;
};

export function UsersPage() {
  const [confirm, confirmDialog] = useConfirm();
  const [q, setQ] = useState("");
  const [role, setRole] = useState("");
  const [users, setUsers] = useState<AdminUser[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function load(nextRole = role) {
    setBusy(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      if (nextRole) params.set("role", nextRole);
      const qs = params.toString();
      const data = await apiFetch<{ users: AdminUser[] }>(`/v1/admin/users${qs ? `?${qs}` : ""}`);
      setUsers(data.users);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function patch(u: AdminUser, body: { role?: "user" | "admin"; disabled?: boolean }) {
    const who = u.name || u.email;
    if (body.role === "user" || body.disabled) {
      const ok = await confirm(
        body.disabled
          ? { title: `Disable ${who}?`, description: "They are signed out and can't sign in until enabled again.", confirmLabel: "Disable", danger: true }
          : { title: `Remove admin from ${who}?`, description: "ADMIN_EMAILS accounts get admin back on their next sign-in.", confirmLabel: "Remove admin", danger: true },
      );
      if (!ok) return;
    }
    setError("");
    try {
      await apiFetch(`/v1/admin/users/${u.id}`, { method: "PATCH", body: JSON.stringify(body) });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Update failed");
    }
  }

  const onSearch = (e: FormEvent) => {
    e.preventDefault();
    void load();
  };

  return (
    <>
      {confirmDialog}
      <PageHeader title="Users" description="Everyone who signed in to any wpseemol app." />
      <ErrorNote>{error}</ErrorNote>

      <Card className="gap-0 py-0">
        <form onSubmit={onSearch} className="flex flex-wrap items-center gap-2 border-b border-line p-3">
          <div className="relative min-w-0 flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search name, email, username"
              maxLength={100}
              className="pl-9"
            />
          </div>
          <NativeSelect
            value={role}
            onChange={(e) => {
              setRole(e.target.value);
              void load(e.target.value);
            }}
            className="w-auto"
            aria-label="Role"
          >
            <option value="">All roles</option>
            <option value="user">Users</option>
            <option value="admin">Admins</option>
          </NativeSelect>
          <Button type="submit" variant="secondary" disabled={busy}>
            Search
          </Button>
          <span className="ml-auto text-xs text-muted">{users ? `${formatNumber(users.length)} shown` : ""}</span>
        </form>

        <CardContent className="px-0">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-4">User</TableHead>
                <TableHead>Role</TableHead>
                <TableHead className="hidden text-right md:table-cell">Posts</TableHead>
                <TableHead className="hidden lg:table-cell">Joined</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-12 pr-4">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {!users
                ? Array.from({ length: 6 }, (_, i) => (
                    <TableRow key={i}>
                      <TableCell colSpan={6} className="px-4">
                        <Skeleton className="h-8 w-full" />
                      </TableCell>
                    </TableRow>
                  ))
                : users.map((u) => {
                    const name = u.name || u.username || u.email;
                    return (
                      <TableRow key={u.id} className={u.disabledAt ? "opacity-60" : undefined}>
                        <TableCell className="pl-4">
                          <div className="flex min-w-0 items-center gap-3">
                            <Avatar src={u.image} name={name} />
                            <div className="min-w-0">
                              <p className="truncate font-medium">{name}</p>
                              <p className="truncate text-xs text-muted">
                                {u.email}
                                {u.username ? ` · @${u.username}` : ""}
                              </p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          {u.role === "admin" ? (
                            <Badge>
                              <Shield /> Admin
                            </Badge>
                          ) : (
                            <Badge variant="secondary">User</Badge>
                          )}
                        </TableCell>
                        <TableCell className="hidden text-right font-mono text-xs md:table-cell">{u.postCount}</TableCell>
                        <TableCell className="hidden text-xs text-muted lg:table-cell">{timeAgo(u.createdAt)}</TableCell>
                        <TableCell>
                          {u.disabledAt ? <Badge variant="danger">Disabled</Badge> : <Badge variant="success">Active</Badge>}
                        </TableCell>
                        <TableCell className="pr-4">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon-sm">
                                <MoreHorizontal />
                                <span className="sr-only">Actions for {name}</span>
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              {u.role === "admin" ? (
                                <DropdownMenuItem onSelect={() => void patch(u, { role: "user" })}>
                                  <ShieldOff /> Remove admin
                                </DropdownMenuItem>
                              ) : (
                                <DropdownMenuItem onSelect={() => void patch(u, { role: "admin" })}>
                                  <Shield /> Make admin
                                </DropdownMenuItem>
                              )}
                              <DropdownMenuSeparator />
                              {u.disabledAt ? (
                                <DropdownMenuItem onSelect={() => void patch(u, { disabled: false })}>
                                  <CheckCircle2 /> Enable account
                                </DropdownMenuItem>
                              ) : (
                                <DropdownMenuItem
                                  className="text-danger [&_svg]:text-danger"
                                  onSelect={() => void patch(u, { disabled: true })}
                                >
                                  <Ban /> Disable account
                                </DropdownMenuItem>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    );
                  })}
            </TableBody>
          </Table>
          {users && !users.length ? <p className="py-10 text-center text-sm text-muted">No users found.</p> : null}
        </CardContent>
      </Card>
    </>
  );
}
