import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ChevronLeft, ChevronRight, Megaphone, Pause, Play, Plus, Search, Trash2 } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { formatNumber } from "@/lib/format";
import { useConfirm } from "@/components/ConfirmDialog";
import { ErrorNote, PageHeader } from "@/components/layout/AppShell";
import { StatCard } from "@/components/StatCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input, Label, NativeSelect } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/misc";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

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

type Form = typeof EMPTY_FORM;
type FieldErrors = Partial<Record<keyof Form, string>>;

/** Same limits as backend-api `adInputSchema`. */
const LIMITS = { headline: 120, body: 240, cta: 40, label: 60, url: 500 } as const;
const URL_OR_PATH = (v: string) => /^\/(?![/\\])\S*$/.test(v) || /^https:\/\/\S+$/i.test(v);

function clean(v: string) {
  return v.replace(/\s+/g, " ").trim();
}

function checkForm(f: Form): FieldErrors {
  const e: FieldErrors = {};
  const text = (key: "headline" | "body" | "cta" | "label", label: string, min: number) => {
    const v = clean(f[key]);
    if (v.length < min) e[key] = min > 1 ? `${label} needs at least ${min} characters.` : `${label} is required.`;
    else if (v.length > LIMITS[key]) e[key] = `${label} must be at most ${LIMITS[key]} characters.`;
    else if (/[<>]/.test(v)) e[key] = `${label} can't contain < or >.`;
  };
  text("headline", "Headline", 2);
  text("body", "Body", 2);
  text("cta", "Button text", 1);
  text("label", "Label", 0);
  const url = f.url.trim();
  if (!url) e.url = "Link is required.";
  else if (!URL_OR_PATH(url)) e.url = "Use an https:// URL or a path starting with /";
  const media = f.mediaUrl.trim();
  if (media && !URL_OR_PATH(media)) e.mediaUrl = "Use an https:// URL or a path starting with /";
  return e;
}

function FieldError({ id, children }: { id: string; children?: string }) {
  if (!children) return null;
  return (
    <p id={id} className="text-xs text-danger">
      {children}
    </p>
  );
}

export function AdsPage() {
  const [confirm, confirmDialog] = useConfirm();
  const [data, setData] = useState<AdsResponse | null>(null);
  const [q, setQ] = useState("");
  const [advertiser, setAdvertiser] = useState("");
  const [page, setPage] = useState(1);
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");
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
    const found = checkForm(form);
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    setFormError("");
    try {
      await apiFetch("/v1/admin/ads", {
        method: "POST",
        body: JSON.stringify({
          advertiser: form.advertiser,
          kind: form.kind,
          design: form.design,
          active: form.active,
          headline: clean(form.headline),
          body: clean(form.body),
          cta: clean(form.cta),
          label: clean(form.label) || null,
          url: form.url.trim(),
          mediaUrl: form.mediaUrl.trim() || null,
        }),
      });
      setForm({ ...EMPTY_FORM, advertiser: form.advertiser, kind: form.kind });
      setShowForm(false);
      setNotice("Ad created — it is live in every app within ~20 minutes.");
      setPage(1);
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Create failed");
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(ad: Ad) {
    try {
      await apiFetch(`/v1/admin/ads/${ad.id}`, { method: "PATCH", body: JSON.stringify({ active: !ad.active }) });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Update failed");
    }
  }

  async function deleteAd(ad: Ad) {
    const ok = await confirm({
      title: "Delete this ad?",
      description: `"${ad.headline}" will be removed from every app. This can't be undone.`,
      confirmLabel: "Delete ad",
      danger: true,
    });
    if (!ok) return;
    try {
      await apiFetch(`/v1/admin/ads/${ad.id}`, { method: "DELETE" });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Delete failed");
    }
  }

  const options = data?.options;
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  const set = <K extends keyof Form>(key: K, value: Form[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };
  const field = (key: keyof Form) => ({
    id: `ad-${key}`,
    "aria-invalid": errors[key] ? true : undefined,
    "aria-describedby": errors[key] ? `ad-${key}-error` : undefined,
  });
  const topAdvertisers = data ? Object.entries(data.byAdvertiser).sort((a, b) => b[1] - a[1]) : [];

  return (
    <>
      {confirmDialog}
      <PageHeader
        title="Ads"
        description="Sponsored units shown across the ecosystem apps (never on wpseemol.site or here)."
        actions={
          <Button onClick={() => setShowForm(true)} disabled={!options}>
            <Plus /> New ad
          </Button>
        }
      />
      <ErrorNote>{error}</ErrorNote>
      {notice ? (
        <p className="mb-4 rounded-lg border border-signal/30 bg-signal/10 px-4 py-3 text-sm text-signal">{notice}</p>
      ) : null}

      <div className="mb-4 grid gap-4 sm:grid-cols-3">
        <StatCard label="Active ads" icon={Play} loading={!data} value={formatNumber(data?.activeTotal)} />
        <StatCard
          label="Paused"
          icon={Pause}
          loading={!data}
          value={formatNumber(data ? Object.values(data.byAdvertiser).reduce((a, b) => a + b, 0) - data.activeTotal : 0)}
        />
        <StatCard
          label="Advertisers"
          icon={Megaphone}
          loading={!data}
          value={formatNumber(topAdvertisers.length)}
          hint={topAdvertisers
            .slice(0, 3)
            .map(([k, n]) => `${k} ${n}`)
            .join(" · ")}
        />
      </div>

      <Card className="gap-0 py-0">
        <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
          <div className="relative min-w-0 flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
            <Input
              placeholder="Search headline, body, CTA"
              maxLength={100}
              value={q}
              className="pl-9"
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <NativeSelect
            value={advertiser}
            aria-label="Advertiser"
            className="w-auto"
            onChange={(e) => {
              setAdvertiser(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All advertisers</option>
            {options?.advertisers.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </NativeSelect>
          <span className="ml-auto text-xs text-muted">{data ? `${formatNumber(data.total)} ads` : "Loading…"}</span>
        </div>

        <CardContent className="px-0">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-4">Ad</TableHead>
                <TableHead className="hidden md:table-cell">Advertiser</TableHead>
                <TableHead className="hidden lg:table-cell">Design</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-12 pr-4">
                  <span className="sr-only">Delete</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {!data
                ? Array.from({ length: 6 }, (_, i) => (
                    <TableRow key={i}>
                      <TableCell colSpan={5} className="px-4">
                        <Skeleton className="h-10 w-full" />
                      </TableCell>
                    </TableRow>
                  ))
                : data.ads.map((ad) => (
                    <TableRow key={ad.id} className={cn(!ad.active && "opacity-60")}>
                      <TableCell className="max-w-0 w-full pl-4">
                        <p className="truncate font-medium">{ad.headline}</p>
                        <p className="truncate text-xs text-muted">{ad.body}</p>
                        <p className="truncate font-mono text-2xs text-muted">
                          [{ad.cta}] → {ad.url}
                          {ad.mediaUrl ? ` · img ${ad.mediaUrl}` : ""}
                        </p>
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        <p className="whitespace-nowrap">{ad.advertiser}</p>
                        <p className="text-xs text-muted">{ad.kind}</p>
                      </TableCell>
                      <TableCell className="hidden font-mono text-xs text-muted lg:table-cell">{ad.design}</TableCell>
                      <TableCell>
                        <button
                          type="button"
                          onClick={() => void toggleActive(ad)}
                          title={ad.active ? "Pause" : "Resume"}
                          className="rounded-md"
                        >
                          {ad.active ? (
                            <Badge variant="success">
                              <Play /> Active
                            </Badge>
                          ) : (
                            <Badge variant="secondary">
                              <Pause /> Paused
                            </Badge>
                          )}
                        </button>
                      </TableCell>
                      <TableCell className="pr-4">
                        <Button variant="ghost" size="icon-sm" className="text-danger" onClick={() => void deleteAd(ad)}>
                          <Trash2 />
                          <span className="sr-only">Delete ad</span>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
            </TableBody>
          </Table>
          {data && !data.ads.length ? <p className="py-10 text-center text-sm text-muted">No ads match.</p> : null}
        </CardContent>

        {pages > 1 ? (
          <div className="flex items-center justify-between gap-2 border-t border-line p-3">
            <span className="text-xs text-muted">
              Page {page} of {pages}
            </span>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                <ChevronLeft /> Prev
              </Button>
              <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>
                Next <ChevronRight />
              </Button>
            </div>
          </div>
        ) : null}
      </Card>

      <Dialog
        open={showForm}
        onOpenChange={(o) => {
          setShowForm(o);
          if (!o) setFormError("");
        }}
      >
        <DialogContent size="lg">
          <DialogHeader>
            <DialogTitle>New ad</DialogTitle>
            <DialogDescription>Goes live in every app (except the advertiser's own) within ~20 minutes.</DialogDescription>
          </DialogHeader>
          <DialogBody>
            <form id="ad-form" noValidate onSubmit={createAd} className="grid gap-4">
              {formError ? <ErrorNote>{formError}</ErrorNote> : null}
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="grid gap-1.5">
                  <Label htmlFor="ad-advertiser">Advertiser</Label>
                  <NativeSelect id="ad-advertiser" value={form.advertiser} onChange={(e) => set("advertiser", e.target.value)}>
                    {options?.advertisers.map((a) => (
                      <option key={a}>{a}</option>
                    ))}
                  </NativeSelect>
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="ad-kind">Kind</Label>
                  <NativeSelect id="ad-kind" value={form.kind} onChange={(e) => set("kind", e.target.value)}>
                    {options?.kinds.map((k) => (
                      <option key={k}>{k}</option>
                    ))}
                  </NativeSelect>
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="ad-design">Design</Label>
                  <NativeSelect id="ad-design" value={form.design} onChange={(e) => set("design", e.target.value)}>
                    {options?.designs.map((d) => (
                      <option key={d}>{d}</option>
                    ))}
                  </NativeSelect>
                </div>
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="ad-headline">Headline</Label>
                <Input {...field("headline")} maxLength={LIMITS.headline} value={form.headline} onChange={(e) => set("headline", e.target.value)} />
                <FieldError id="ad-headline-error">{errors.headline}</FieldError>
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="ad-body">Body text</Label>
                <Input {...field("body")} maxLength={LIMITS.body} value={form.body} onChange={(e) => set("body", e.target.value)} />
                <FieldError id="ad-body-error">{errors.body}</FieldError>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-1.5">
                  <Label htmlFor="ad-cta">Button text</Label>
                  <Input {...field("cta")} maxLength={LIMITS.cta} value={form.cta} onChange={(e) => set("cta", e.target.value)} />
                  <FieldError id="ad-cta-error">{errors.cta}</FieldError>
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="ad-label">
                    Label <span className="font-normal text-muted">(optional)</span>
                  </Label>
                  <Input {...field("label")} maxLength={LIMITS.label} value={form.label} onChange={(e) => set("label", e.target.value)} />
                  <FieldError id="ad-label-error">{errors.label}</FieldError>
                </div>
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="ad-url">Link</Label>
                <Input
                  {...field("url")}
                  maxLength={LIMITS.url}
                  placeholder="https://… or /play/ai (opens on the advertiser's app)"
                  value={form.url}
                  onChange={(e) => set("url", e.target.value)}
                />
                <FieldError id="ad-url-error">{errors.url}</FieldError>
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="ad-mediaUrl">
                  Image <span className="font-normal text-muted">(optional)</span>
                </Label>
                <Input
                  {...field("mediaUrl")}
                  maxLength={LIMITS.url}
                  placeholder="https://… or /ads/arena-board.svg"
                  value={form.mediaUrl}
                  onChange={(e) => set("mediaUrl", e.target.value)}
                />
                <FieldError id="ad-mediaUrl-error">{errors.mediaUrl}</FieldError>
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={form.active}
                  onChange={(e) => set("active", e.target.checked)}
                  className="size-4 accent-brand-600"
                />
                Active right away
              </label>
            </form>
          </DialogBody>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowForm(false)}>
              Cancel
            </Button>
            <Button type="submit" form="ad-form" disabled={busy}>
              {busy ? "Saving…" : "Create ad"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
