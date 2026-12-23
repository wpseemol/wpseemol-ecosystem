import { ExternalLink, Image as ImageIcon, LayoutPanelTop, RectangleHorizontal, Type } from "lucide-react";
import type { AdFormat } from "@/lib/admin-types";
import { cn } from "@/lib/utils";

export const FORMAT_META: Record<AdFormat, { label: string; hint: string; icon: typeof Type }> = {
  card: { label: "Card", hint: "Headline, text and a button — optional image", icon: LayoutPanelTop },
  poster: { label: "Poster", hint: "One image that is the link (portrait or square)", icon: ImageIcon },
  banner: { label: "Banner", hint: "Wide image strip with a short line and button", icon: RectangleHorizontal },
  text: { label: "Text link", hint: "Only text: headline, one line and the link", icon: Type },
};

type PreviewAd = {
  format: AdFormat;
  headline: string;
  body: string;
  cta: string;
  url: string;
  mediaUrl: string | null;
  advertiser: string;
};

function host(url: string, advertiser: string) {
  if (url.startsWith("/")) return `${advertiser} app${url}`;
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url || "link";
  }
}

/** Admin-side look of an ad in each format (close to the shared ad kit). */
export function AdPreview({ ad, className }: { ad: PreviewAd; className?: string }) {
  const headline = ad.headline || "Your headline";
  const cta = ad.cta || "Learn more";
  const where = host(ad.url, ad.advertiser);
  const img = ad.mediaUrl ? <img src={ad.mediaUrl} alt="" className="size-full object-cover" loading="lazy" /> : null;
  const noImg = (
    <div className="grid size-full place-items-center bg-surface text-muted">
      <ImageIcon className="size-6" />
    </div>
  );
  const mark = <span className="rounded-sm bg-brand-500 px-1 text-2xs font-bold text-white">Ad</span>;

  if (ad.format === "poster") {
    return (
      <div className={cn("relative overflow-hidden rounded-lg border border-line bg-elev", className)}>
        <div className="aspect-4/5 max-h-72 w-full">{img ?? noImg}</div>
        <div className="absolute top-2 left-2">{mark}</div>
        <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-linear-to-t from-black/70 to-transparent p-2.5 pt-8 text-white">
          <span className="truncate text-xs font-semibold">{headline}</span>
          <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-2xs font-bold text-black">{cta}</span>
        </div>
      </div>
    );
  }

  if (ad.format === "banner") {
    return (
      <div className={cn("overflow-hidden rounded-lg border border-line bg-elev", className)}>
        <div className="relative aspect-6/1 min-h-14 w-full">
          {img ?? noImg}
          <div className="absolute top-1.5 left-1.5">{mark}</div>
        </div>
        <div className="flex items-center justify-between gap-2 px-2.5 py-1.5">
          <span className="truncate text-xs font-semibold">{headline}</span>
          <span className="shrink-0 rounded-full border border-brand-500/40 px-2 py-0.5 text-2xs font-bold text-brand-500">{cta}</span>
        </div>
      </div>
    );
  }

  if (ad.format === "text") {
    return (
      <div className={cn("rounded-lg border border-line bg-elev p-3", className)}>
        <p className="flex items-center gap-1.5 text-2xs text-muted">
          {mark} {where}
        </p>
        <p className="mt-1 text-sm font-semibold text-brand-500">{headline}</p>
        <p className="mt-0.5 line-clamp-2 text-xs text-body">{ad.body || "One line about the offer."}</p>
        <p className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-brand-500">
          {cta} <ExternalLink className="size-3" />
        </p>
      </div>
    );
  }

  return (
    <div className={cn("overflow-hidden rounded-lg border border-line bg-elev", className)}>
      {ad.mediaUrl ? <div className="aspect-video max-h-32 w-full">{img}</div> : null}
      <div className="p-3">
        <p className="flex items-center gap-1.5 text-2xs text-muted">
          {mark} {where}
        </p>
        <p className="mt-1 text-sm font-semibold">{headline}</p>
        <p className="mt-0.5 line-clamp-2 text-xs text-body">{ad.body || "Short text about the offer."}</p>
        <span className="mt-2 inline-flex rounded-full bg-brand-500 px-2.5 py-1 text-2xs font-bold text-white">{cta}</span>
      </div>
    </div>
  );
}
