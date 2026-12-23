import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  List,
  Megaphone,
  Pause,
  Play,
  Plus,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import { errorMessage, useAdsQuery, useCreateAdMutation, useDeleteAdMutation, useSetAdActiveMutation } from "@/store/api";
import { uploadAdImage } from "@/lib/api";
import type { Ad, AdFormat } from "@/lib/admin-types";
import { formatNumber } from "@/lib/format";
import { useConfirm } from "@/components/ConfirmDialog";
import { ErrorNote, PageHeader } from "@/components/layout/AppShell";
import { StatCard } from "@/components/StatCard";
import { AdPreview, FORMAT_META } from "@/components/ads/AdPreview";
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

const FORMATS: AdFormat[] = ["card", "poster", "banner", "text"];
const PAGE_SIZES = [12, 24, 48, 96];
const VIEW_KEY = "admin-ads-view";
const SIZE_KEY = "admin-ads-page-size";
const IMAGE_MAX_BYTES = 1536 * 1024;

const EMPTY_FORM = {
  format: "card" as AdFormat,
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

const needsImage = (f: AdFormat) => f === "poster" || f === "banner";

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
  text("body", "Body", f.format === "card" || f.format === "text" ? 2 : 0);
  text("cta", "Button text", f.format === "card" ? 1 : 0);
  text("label", "Label", 0);
  const url = f.url.trim();
  if (!url) e.url = "Link is required.";
  else if (!URL_OR_PATH(url)) e.url = "Use an https:// URL or a path starting with /";
  const media = f.mediaUrl.trim();
  if (needsImage(f.format) && !media) e.mediaUrl = `A ${f.format} ad needs an image — upload one or paste its link.`;
  else if (media && !URL_OR_PATH(media)) e.mediaUrl = "Use an https:// URL or a path starting with /";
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

function readStored<T>(key: string, ok: (v: string) => boolean, fallback: T, map: (v: string) => T): T {
  try {
    const v = localStorage.getItem(key);
    return v && ok(v) ? map(v) : fallback;
  } catch {
    return fallback;
  }
}

function StatusBadge({ ad, onToggle }: { ad: Ad; onToggle: () => void }) {
  return (
    <button type="button" onClick={onToggle} title={ad.active ? "Pause" : "Resume"} className="rounded-md">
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
  );
}

export function AdsPage() {
  const [confirm, confirmDialog] = useConfirm();
  const [q, setQ] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [advertiser, setAdvertiser] = useState("");
  const [formatFilter, setFormatFilter] = useState("");
  const [page, setPage] = useState(1);
  const [view, setView] = useState<"list" | "grid">(() =>
    readStored(VIEW_KEY, (v) => v === "list" || v === "grid", "list", (v) => v as "list" | "grid"),
  );
  const [pageSize, setPageSize] = useState(() =>
    readStored(SIZE_KEY, (v) => PAGE_SIZES.includes(Number(v)), 24, Number),
  );
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [showForm, setShowForm] = useState(false);
  const [actionError, setActionError] = useState("");
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedQ(q), 250);
    return () => window.clearTimeout(t);
  }, [q]);

  useEffect(() => {
    try {
      localStorage.setItem(VIEW_KEY, view);
      localStorage.setItem(SIZE_KEY, String(pageSize));
    } catch {
      /* storage blocked */
    }
  }, [view, pageSize]);

  const { data, error: queryError, isFetching } = useAdsQuery({
    page,
    pageSize,
    q: debouncedQ,
    advertiser,
    format: formatFilter,
  });
  const [createAdMutation, { isLoading: busy }] = useCreateAdMutation();
  const [setAdActive] = useSetAdActiveMutation();
  const [deleteAdMutation] = useDeleteAdMutation();
  const error = actionError || errorMessage(queryError);

  function openCreate(format: AdFormat = "card") {
    setForm((f) => ({ ...f, format }));
    setErrors({});
    setFormError("");
    setShowForm(true);
  }

  async function createAd(e: FormEvent) {
    e.preventDefault();
    const found = checkForm(form);
    setErrors(found);
    if (Object.keys(found).length) return;
    setFormError("");
    const result = await createAdMutation({
      format: form.format,
      advertiser: form.advertiser,
      kind: form.kind,
      design: form.design,
      active: form.active,
      headline: clean(form.headline),
      body: clean(form.body) || null,
      cta: clean(form.cta) || null,
      label: clean(form.label) || null,
      url: form.url.trim(),
      mediaUrl: form.format === "text" ? null : form.mediaUrl.trim() || null,
    });
    if ("error" in result) {
      setFormError(errorMessage(result.error) || "Create failed");
      return;
    }
    setForm({ ...EMPTY_FORM, advertiser: form.advertiser, kind: form.kind, format: form.format });
    setShowForm(false);
    setNotice(`${FORMAT_META[form.format].label} ad created — it is live in every app within ~20 minutes.`);
    setPage(1);
  }

  async function pickImage(file: File | undefined) {
    if (!file) return;
    if (!/^image\/(jpeg|png|webp|gif)$/.test(file.type)) {
      setErrors((e) => ({ ...e, mediaUrl: "Use a JPEG, PNG, WebP or GIF image." }));
      return;
    }
    if (file.size > IMAGE_MAX_BYTES) {
      setErrors((e) => ({ ...e, mediaUrl: `Image is ${Math.round(file.size / 1024)} KB — max 1.5 MB.` }));
      return;
    }
    setUploading(true);
    setErrors((e) => ({ ...e, mediaUrl: undefined }));
    try {
      const url = await uploadAdImage(file);
      setForm((f) => ({ ...f, mediaUrl: url }));
    } catch (err) {
      setErrors((e) => ({ ...e, mediaUrl: err instanceof Error ? err.message : "Upload failed." }));
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function toggleActive(ad: Ad) {
    setActionError("");
    const result = await setAdActive({ id: ad.id, active: !ad.active });
    if ("error" in result) setActionError(errorMessage(result.error) || "Update failed");
  }

  async function deleteAd(ad: Ad) {
    const ok = await confirm({
      title: "Delete this ad?",
      description: `"${ad.headline}" will be removed from every app. This can't be undone.`,
      confirmLabel: "Delete ad",
      danger: true,
    });
    if (!ok) return;
    setActionError("");
    const result = await deleteAdMutation(ad.id);
    if ("error" in result) setActionError(errorMessage(result.error) || "Delete failed");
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
  const allAds = data ? Object.values(data.byAdvertiser).reduce((a, b) => a + b, 0) : 0;
  const fmt = form.format;
  const ads = data?.ads ?? [];

  return (
    <>
      {confirmDialog}
      <PageHeader
        title="Ads"
        description="Sponsored units shown across the ecosystem apps (never on wpseemol.site or here)."
        actions={
          <Button onClick={() => openCreate(form.format)} disabled={!options}>
            <Plus /> New ad
          </Button>
        }
      />
      <ErrorNote>{error}</ErrorNote>
      {notice ? (
        <p className="mb-4 rounded-lg border border-signal/30 bg-signal/10 px-4 py-3 text-sm text-signal">{notice}</p>
      ) : null}

      <div className="mb-4 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Active ads" icon={Play} loading={!data} value={formatNumber(data?.activeTotal)} />
        <StatCard label="Paused" icon={Pause} loading={!data} value={formatNumber(data ? allAds - data.activeTotal : 0)} />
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
        <StatCard
          label="Posters · Banners"
          icon={LayoutGrid}
          loading={!data}
          value={`${formatNumber(data?.byFormat.poster ?? 0)} · ${formatNumber(data?.byFormat.banner ?? 0)}`}
          hint={`Cards ${formatNumber(data?.byFormat.card ?? 0)} · Text ${formatNumber(data?.byFormat.text ?? 0)}`}
        />
      </div>

      <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {FORMATS.map((f) => {
          const M = FORMAT_META[f];
          return (
            <button
              key={f}
              type="button"
              disabled={!options}
              onClick={() => openCreate(f)}
              className="flex items-start gap-3 rounded-xl border border-line bg-elev p-3 text-left transition-colors hover:border-brand-500/60 disabled:opacity-50"
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-500/10 text-brand-500">
                <M.icon className="size-4.5" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold">New {M.label.toLowerCase()}</span>
                <span className="block text-xs text-muted">{M.hint}</span>
              </span>
            </button>
          );
        })}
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
          <NativeSelect
            value={formatFilter}
            aria-label="Ad type"
            className="w-auto"
            onChange={(e) => {
              setFormatFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All types</option>
            {FORMATS.map((f) => (
              <option key={f} value={f}>
                {FORMAT_META[f].label}
              </option>
            ))}
          </NativeSelect>
          <div className="ml-auto flex items-center gap-2">
            <span className="hidden text-xs text-muted sm:inline">{data ? `${formatNumber(data.total)} ads` : "Loading…"}</span>
            <div className="inline-flex rounded-lg border border-line bg-surface p-0.5" role="group" aria-label="View">
              {(
                [
                  ["list", List, "List view"],
                  ["grid", LayoutGrid, "Grid view"],
                ] as const
              ).map(([v, Icon, label]) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setView(v)}
                  aria-pressed={view === v}
                  title={label}
                  className={cn(
                    "grid size-8 place-items-center rounded-md text-muted transition-colors hover:text-body",
                    view === v && "bg-elev text-body shadow-sm",
                  )}
                >
                  <Icon className="size-4" />
                  <span className="sr-only">{label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <CardContent className={cn("px-0 transition-opacity", isFetching && data && "opacity-60")}>
          {view === "grid" ? (
            <div className="grid gap-3 p-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
              {!data
                ? Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-56 w-full" />)
                : ads.map((ad) => (
                    <div
                      key={ad.id}
                      className={cn("flex flex-col gap-2 rounded-xl border border-line bg-surface p-2", !ad.active && "opacity-60")}
                    >
                      <AdPreview ad={ad} />
                      <div className="flex items-center gap-2 px-1">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-medium">
                            {FORMAT_META[ad.format]?.label ?? ad.format} · {ad.advertiser}
                          </p>
                          <p className="truncate font-mono text-2xs text-muted">{ad.url}</p>
                        </div>
                        <StatusBadge ad={ad} onToggle={() => void toggleActive(ad)} />
                        <Button variant="ghost" size="icon-sm" className="text-danger" onClick={() => void deleteAd(ad)}>
                          <Trash2 />
                          <span className="sr-only">Delete ad</span>
                        </Button>
                      </div>
                    </div>
                  ))}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-4">Ad</TableHead>
                  <TableHead className="hidden sm:table-cell">Type</TableHead>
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
                        <TableCell colSpan={6} className="px-4">
                          <Skeleton className="h-10 w-full" />
                        </TableCell>
                      </TableRow>
                    ))
                  : ads.map((ad) => (
                      <TableRow key={ad.id} className={cn(!ad.active && "opacity-60")}>
                        <TableCell className="max-w-0 w-full pl-4">
                          <div className="flex items-center gap-3">
                            {ad.mediaUrl ? (
                              <img
                                src={ad.mediaUrl}
                                alt=""
                                loading="lazy"
                                className={cn(
                                  "shrink-0 rounded-md border border-line object-cover",
                                  ad.format === "banner" ? "h-8 w-20" : "size-10",
                                )}
                              />
                            ) : null}
                            <div className="min-w-0">
                              <p className="truncate font-medium">{ad.headline}</p>
                              {ad.body ? <p className="truncate text-xs text-muted">{ad.body}</p> : null}
                              <p className="truncate font-mono text-2xs text-muted">
                                [{ad.cta}] → {ad.url}
                              </p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="hidden whitespace-nowrap sm:table-cell">
                          <Badge variant="secondary">{FORMAT_META[ad.format]?.label ?? ad.format}</Badge>
                        </TableCell>
                        <TableCell className="hidden md:table-cell">
                          <p className="whitespace-nowrap">{ad.advertiser}</p>
                          <p className="text-xs text-muted">{ad.kind}</p>
                        </TableCell>
                        <TableCell className="hidden font-mono text-xs text-muted lg:table-cell">{ad.design}</TableCell>
                        <TableCell>
                          <StatusBadge ad={ad} onToggle={() => void toggleActive(ad)} />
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
          )}
          {data && !ads.length ? <p className="py-10 text-center text-sm text-muted">No ads match.</p> : null}
        </CardContent>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line p-3">
          <div className="flex items-center gap-2 text-xs text-muted">
            <span>
              Page {page} of {pages}
            </span>
            <NativeSelect
              value={pageSize}
              aria-label="Ads per page"
              className="h-8 w-auto text-xs"
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
            >
              {(data?.pageSizes ?? PAGE_SIZES).map((n) => (
                <option key={n} value={n}>
                  {n} / page
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              <ChevronLeft /> Prev
            </Button>
            <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>
              Next <ChevronRight />
            </Button>
          </div>
        </div>
      </Card>

      <Dialog
        open={showForm}
        onOpenChange={(o) => {
          if (uploading) return;
          setShowForm(o);
          if (!o) setFormError("");
        }}
      >
        <DialogContent size="lg">
          <DialogHeader>
            <DialogTitle>New {FORMAT_META[fmt].label.toLowerCase()} ad</DialogTitle>
            <DialogDescription>Goes live in every app (except the advertiser's own) within ~20 minutes.</DialogDescription>
          </DialogHeader>
          <DialogBody>
            <form id="ad-form" noValidate onSubmit={createAd} className="grid gap-4">
              {formError ? <ErrorNote>{formError}</ErrorNote> : null}

              <fieldset className="grid gap-1.5">
                <legend className="mb-1.5 text-sm font-medium">Ad type</legend>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {FORMATS.map((f) => {
                    const M = FORMAT_META[f];
                    return (
                      <button
                        key={f}
                        type="button"
                        aria-pressed={fmt === f}
                        onClick={() => {
                          set("format", f);
                          setErrors({});
                        }}
                        className={cn(
                          "flex flex-col items-start gap-1 rounded-lg border p-2.5 text-left transition-colors",
                          fmt === f ? "border-brand-500 bg-brand-500/10" : "border-line hover:border-brand-500/50",
                        )}
                      >
                        <M.icon className={cn("size-4", fmt === f ? "text-brand-500" : "text-muted")} />
                        <span className="text-sm font-semibold">{M.label}</span>
                      </button>
                    );
                  })}
                </div>
                <p className="text-xs text-muted">{FORMAT_META[fmt].hint}</p>
              </fieldset>

              <div className="grid gap-4 sm:grid-cols-[1fr_14rem]">
                <div className="grid content-start gap-4">
                  <div className="grid gap-4 sm:grid-cols-2">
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

                  {fmt !== "text" ? (
                    <div className="grid gap-1.5">
                      <Label htmlFor="ad-mediaUrl">
                        {fmt === "poster" ? "Poster image" : fmt === "banner" ? "Banner image" : "Image"}{" "}
                        {fmt === "card" ? <span className="font-normal text-muted">(optional)</span> : null}
                      </Label>
                      <div className="flex gap-2">
                        <Input
                          {...field("mediaUrl")}
                          maxLength={LIMITS.url}
                          placeholder="https://… or upload →"
                          value={form.mediaUrl}
                          onChange={(e) => set("mediaUrl", e.target.value)}
                        />
                        <Button type="button" variant="outline" disabled={uploading} onClick={() => fileRef.current?.click()}>
                          <Upload /> {uploading ? "Uploading…" : "Upload"}
                        </Button>
                        <input
                          ref={fileRef}
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/gif"
                          className="hidden"
                          onChange={(e) => void pickImage(e.target.files?.[0])}
                        />
                      </div>
                      <p className="text-xs text-muted">
                        {fmt === "poster"
                          ? "Portrait or square works best (e.g. 800×1000). JPEG / PNG / WebP / GIF, max 1.5 MB."
                          : fmt === "banner"
                            ? "Wide image, about 6:1 (e.g. 1200×200). JPEG / PNG / WebP / GIF, max 1.5 MB."
                            : "JPEG / PNG / WebP / GIF, max 1.5 MB."}
                      </p>
                      <FieldError id="ad-mediaUrl-error">{errors.mediaUrl}</FieldError>
                    </div>
                  ) : null}

                  <div className="grid gap-1.5">
                    <Label htmlFor="ad-headline">{fmt === "poster" ? "Title (shown on the poster + alt text)" : "Headline"}</Label>
                    <Input {...field("headline")} maxLength={LIMITS.headline} value={form.headline} onChange={(e) => set("headline", e.target.value)} />
                    <FieldError id="ad-headline-error">{errors.headline}</FieldError>
                  </div>

                  {fmt === "card" || fmt === "text" ? (
                    <div className="grid gap-1.5">
                      <Label htmlFor="ad-body">Text</Label>
                      <Input {...field("body")} maxLength={LIMITS.body} value={form.body} onChange={(e) => set("body", e.target.value)} />
                      <FieldError id="ad-body-error">{errors.body}</FieldError>
                    </div>
                  ) : null}

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="grid gap-1.5">
                      <Label htmlFor="ad-cta">
                        {fmt === "text" ? "Link text" : "Button text"}{" "}
                        {fmt !== "card" ? <span className="font-normal text-muted">(optional)</span> : null}
                      </Label>
                      <Input
                        {...field("cta")}
                        maxLength={LIMITS.cta}
                        placeholder={fmt === "card" ? "" : "Learn more"}
                        value={form.cta}
                        onChange={(e) => set("cta", e.target.value)}
                      />
                      <FieldError id="ad-cta-error">{errors.cta}</FieldError>
                    </div>
                    {fmt === "card" ? (
                      <div className="grid gap-1.5">
                        <Label htmlFor="ad-design">Design</Label>
                        <NativeSelect id="ad-design" value={form.design} onChange={(e) => set("design", e.target.value)}>
                          {options?.designs.map((d) => (
                            <option key={d}>{d}</option>
                          ))}
                        </NativeSelect>
                      </div>
                    ) : (
                      <div className="grid gap-1.5">
                        <Label htmlFor="ad-label">
                          Label <span className="font-normal text-muted">(optional)</span>
                        </Label>
                        <Input {...field("label")} maxLength={LIMITS.label} value={form.label} onChange={(e) => set("label", e.target.value)} />
                        <FieldError id="ad-label-error">{errors.label}</FieldError>
                      </div>
                    )}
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
                </div>

                <div className="grid content-start gap-1.5">
                  <p className="text-sm font-medium">Preview</p>
                  <AdPreview
                    ad={{
                      format: fmt,
                      headline: clean(form.headline),
                      body: clean(form.body),
                      cta: clean(form.cta),
                      url: form.url.trim(),
                      mediaUrl: fmt === "text" ? null : form.mediaUrl.trim() || null,
                      advertiser: form.advertiser,
                    }}
                  />
                </div>
              </div>
            </form>
          </DialogBody>
          <DialogFooter>
            <Button variant="outline" disabled={uploading} onClick={() => setShowForm(false)}>
              Cancel
            </Button>
            <Button type="submit" form="ad-form" disabled={busy || uploading}>
              {busy ? "Saving…" : `Create ${FORMAT_META[fmt].label.toLowerCase()} ad`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
