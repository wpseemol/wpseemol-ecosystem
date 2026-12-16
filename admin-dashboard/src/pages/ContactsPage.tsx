import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

type Contact = {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: string;
  createdAt: string;
};

export function ContactsPage() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    void (async () => {
      try {
        const data = await apiFetch<{ contacts: Contact[] }>(
          "/v1/admin/contacts",
        );
        setContacts(data.contacts);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed");
      }
    })();
  }, []);

  return (
    <div className="card">
      <h1 style={{ marginTop: 0, fontSize: "1.35rem" }}>Contacts</h1>
      {error ? <p className="error">{error}</p> : null}
      <table>
        <thead>
          <tr>
            <th>From</th>
            <th>Subject</th>
            <th>When</th>
          </tr>
        </thead>
        <tbody>
          {contacts.map((c) => (
            <tr key={c.id}>
              <td>
                <strong>{c.name}</strong>
                <div className="muted">{c.email}</div>
              </td>
              <td>
                <div>{c.subject}</div>
                <div className="muted" style={{ marginTop: "0.25rem" }}>
                  {c.message.slice(0, 140)}
                  {c.message.length > 140 ? "…" : ""}
                </div>
              </td>
              <td className="muted">
                {new Date(c.createdAt).toLocaleString()}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!contacts.length && !error ? (
        <p className="muted">No contact inquiries.</p>
      ) : null}
    </div>
  );
}
