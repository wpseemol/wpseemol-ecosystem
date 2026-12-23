import { useConfirm } from "@/components/ConfirmDialog";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { apiFetch } from "@/lib/api";

type Ad = {
  id: string;
  advertiser: string;
  kind: string;
  design: string;
  label: string | null;
  headline: string;
  body: string;
  cta: string;
  url: string;
  mediaUrl: string | null;
  active: boolean;
  createdAt: string;
};

type AdsResponse = {
  ads: Ad[];
  total: number;
  page: number;
  pageSize: number;
  activeTotal: number;
  byAdvertiser: Record<string, number>;
  options: { advertisers: string[]; kinds: string[]; designs: string[] };
};

const EMPTY_FORM = {
  advertiser: "wpseemol",
  kind: "tool",
  design: "classic",
  label: "",
  headline: "",
  body: "",
  cta: "",
  url: "",
  mediaUrl: "",
  active: true,
};

export function AdsPage() {
  const [confirm, confirmDialog] = useConfirm();
  const [data, setData] = useState<AdsResponse | null>(null);
  const [q, setQ] = useState("");
  const [advertiser, setAdvertiser] = useState("");
  const [page, setPage] = useState(1);
  const [form, setForm] = useState(EMPTY_FORM);
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      const params = new URLSearchParams({ page: String(page) });
      if (q.trim()) params.set("q", q.trim());
      if (advertiser) params.set("advertiser", advertiser);
      setData(await apiFetch<AdsResponse>(`/v1/admin/ads?${params}`));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load ads");
    }
  }, [page, q, advertiser]);

  useEffect(() => {
    const t = window.setTimeout(() => void load(), 250);
    return () => window.clearTimeout(t);
  }, [load]);

  async function createAd(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await apiFetch("/v1/admin/ads", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          label: form.label.trim() || null,
          mediaUrl: form.mediaUrl.trim() || null,
        }),
      });
      setForm({ ...EMPTY_FORM, advertiser: form.advertiser, kind: form.kind });
      setNotice("Ad created — it is live in every app within ~20 minutes.");
      setPage(1);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Create failed");
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(ad: Ad) {
    try {
      await apiFetch(`/v1/admin/ads/${ad.id}`, {
        method: "PATCH",
        body: JSON.stringify({ active: !ad.active }),
      });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Update failed");
    }
  }

  async function deleteAd(ad: Ad) {
    if (
      !(await confirm({
        title: "Delete this ad?",
        description: `"${ad.headline}" will be removed from every app. This can't be undone.`,
        confirmLabel: "Delete ad",
        danger: true,
      }))
    )
      return;
    try {
      await apiFetch(`/v1/admin/ads/${ad.id}`, { method: "DELETE" });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Delete failed");
    }
  }

  const options = data?.options;
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  return (
    <div style={{ display: "grid", gap: "1rem" }}>
      {confirmDialog}
      {error ? <p className="error">{error}</p> : null}
      {notice ? <p className="muted">{notice}</p> : null}

      <div className="card">
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "baseline",
            gap: "1rem",
            flexWrap: "wrap",
          }}
        >
          <h1 style={{ margin: 0, fontSize: "1.35rem" }}>Ads</h1>
          <button
            type="button"
            className="btn"
            onClick={() => setShowForm((v) => !v)}
          >
            {showForm ? "Close" : "New ad"}
          </button>
        </div>
        {data ? (
          <p className="muted" style={{ marginBottom: 0 }}>
            {data.activeTotal} active ·{" "}
            {Object.entries(data.byAdvertiser)
              .sort((a, b) => b[1] - a[1])
              .map(([k, n]) => `${k} ${n}`)
              .join(" · ")}
          </p>
        ) : null}
      </div>

      {showForm && options ? (
        <form
          className="card"
          onSubmit={createAd}
          style={{ display: "grid", gap: "0.65rem" }}
        >
          <h2 style={{ margin: 0, fontSize: "1.05rem" }}>Create ad</h2>
          <div className="toolbar" style={{ marginBottom: 0 }}>
            <label>
              Advertiser{" "}
              <select
                value={form.advertiser}
                onChange={(e) => set("advertiser", e.target.value)}
              >
                {options.advertisers.map((a) => (
                  <option key={a}>{a}</option>
                ))}
              </select>
            </label>
            <label>
              Kind{" "}
              <select
                value={form.kind}
                onChange={(e) => set("kind", e.target.value)}
              >
                {options.kinds.map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </label>
            <label>
              Design{" "}
              <select
                value={form.design}
                onChange={(e) => set("design", e.target.value)}
              >
                {options.designs.map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
            </label>
            <label>
              <input
                type="checkbox"
                checked={form.active}
                onChange={(e) => set("active", e.target.checked)}
              />{" "}
              Active
            </label>
          </div>
          <input
            required
            maxLength={120}
            placeholder="Headline"
            value={form.headline}
            onChange={(e) => set("headline", e.target.value)}
          />
          <input
            required
            maxLength={240}
            placeholder="Body text"
            value={form.body}
            onChange={(e) => set("body", e.target.value)}
          />
          <div className="toolbar" style={{ marginBottom: 0 }}>
            <input
              required
              maxLength={40}
              placeholder="Button text (CTA)"
              value={form.cta}
              onChange={(e) => set("cta", e.target.value)}
            />
            <input
              maxLength={60}
              placeholder="Label (optional)"
              value={form.label}
              onChange={(e) => set("label", e.target.value)}
            />
          </div>
          <input
            required
            maxLength={500}
            placeholder="Link — https://… or a path like /play/ai (opens on the advertiser's app)"
            value={form.url}
            onChange={(e) => set("url", e.target.value)}
          />
          <input
            maxLength={500}
            placeholder="Image (optional) — https://… or /ads/arena-board.svg"
            value={form.mediaUrl}
            onChange={(e) => set("mediaUrl", e.target.value)}
          />
          <div>
            <button type="submit" className="btn" disabled={busy}>
              {busy ? "Saving…" : "Create ad"}
            </button>
          </div>
        </form>
      ) : null}

      <div className="card">
        <div className="toolbar">
          <input
            placeholder="Search headline, body, CTA"
              maxLength={100}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
          />
          <select
            value={advertiser}
            onChange={(e) => {
              setAdvertiser(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All advertisers</option>
            {options?.advertisers.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
          <span className="muted" style={{ alignSelf: "center" }}>
            {data ? `${data.total} ads` : "Loading…"}
          </span>
        </div>

        <table>
          <thead>
            <tr>
              <th>Ad</th>
              <th>Advertiser</th>
              <th>Design</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {data?.ads.map((ad) => (
              <tr key={ad.id} style={{ opacity: ad.active ? 1 : 0.55 }}>
                <td>
                  <strong>{ad.headline}</strong>
                  <div className="muted">{ad.body}</div>
                  <div
                    className="muted"
                    style={{ fontFamily: "var(--mono)", fontSize: "0.75rem" }}
                  >
                    [{ad.cta}] → {ad.url}
                    {ad.mediaUrl ? ` · img ${ad.mediaUrl}` : ""}
                  </div>
                </td>
                <td>
                  {ad.advertiser}
                  <div className="muted">{ad.kind}</div>
                </td>
                <td>{ad.design}</td>
                <td>
                  <button
                    type="button"
                    className="btn ghost"
                    onClick={() => void toggleActive(ad)}
                  >
                    {ad.active ? "Active" : "Paused"}
                  </button>
                </td>
                <td>
                  <button
                    type="button"
                    className="btn danger"
                    onClick={() => void deleteAd(ad)}
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {pages > 1 ? (
          <div
            className="toolbar"
            style={{ marginTop: "0.75rem", marginBottom: 0 }}
          >
            <button
              type="button"
              className="btn ghost"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              ← Prev
            </button>
            <span className="muted" style={{ alignSelf: "center" }}>
              Page {page} / {pages}
            </span>
            <button
              type="button"
              className="btn ghost"
              disabled={page >= pages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next →
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
