import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

type AdminUser = {
  id: string;
  email: string;
  name: string | null;
  username: string | null;
  role: "user" | "admin";
  disabledAt: string | null;
  createdAt: string;
  postCount: number;
};

export function UsersPage() {
  const [q, setQ] = useState("");
  const [role, setRole] = useState("");
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function load(nextQ = q, nextRole = role) {
    setBusy(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (nextQ.trim()) params.set("q", nextQ.trim());
      if (nextRole) params.set("role", nextRole);
      const qs = params.toString();
      const data = await apiFetch<{ users: AdminUser[] }>(
        `/v1/admin/users${qs ? `?${qs}` : ""}`,
      );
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

  async function patch(
    id: string,
    body: { role?: "user" | "admin"; disabled?: boolean },
  ) {
    setError("");
    try {
      await apiFetch(`/v1/admin/users/${id}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Update failed");
    }
  }

  return (
    <div className="card">
      <h1 style={{ marginTop: 0, fontSize: "1.35rem" }}>Users</h1>
      <div className="toolbar">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search name, email, username"
          style={{ minWidth: "16rem" }}
        />
        <select value={role} onChange={(e) => setRole(e.target.value)}>
          <option value="">All roles</option>
          <option value="user">user</option>
          <option value="admin">admin</option>
        </select>
        <button
          type="button"
          className="btn"
          disabled={busy}
          onClick={() => void load()}
        >
          Search
        </button>
      </div>
      {error ? <p className="error">{error}</p> : null}
      <table>
        <thead>
          <tr>
            <th>User</th>
            <th>Role</th>
            <th>Posts</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.id}>
              <td>
                <strong>{u.name || u.username || "—"}</strong>
                <div className="muted">{u.email}</div>
              </td>
              <td>{u.role}</td>
              <td>{u.postCount}</td>
              <td>{u.disabledAt ? "Disabled" : "Active"}</td>
              <td style={{ display: "flex", gap: "0.35rem", flexWrap: "wrap" }}>
                {u.role === "admin" ? (
                  <button
                    type="button"
                    className="btn ghost"
                    onClick={() => void patch(u.id, { role: "user" })}
                  >
                    Demote
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn ghost"
                    onClick={() => void patch(u.id, { role: "admin" })}
                  >
                    Make admin
                  </button>
                )}
                {u.disabledAt ? (
                  <button
                    type="button"
                    className="btn ghost"
                    onClick={() => void patch(u.id, { disabled: false })}
                  >
                    Enable
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn danger"
                    onClick={() => void patch(u.id, { disabled: true })}
                  >
                    Disable
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!users.length && !busy ? (
        <p className="muted">No users found.</p>
      ) : null}
    </div>
  );
}
