import Link from "next/link";
import { formatCoord } from "@/lib/geocode";
import { directionsUrl, googleMapsUrl } from "@/lib/share";
import { CopyButton } from "./copy-button";
import { InlineAd } from "./InlineAd";
import { PhotoGallery } from "./photo-gallery";
import { SharedPinMap } from "./shared-pin-map";
import { SiteFooter } from "./site-footer";
import UserAvatar from "./UserAvatar";

type Props = {
    lat: number;
    lng: number;
    title: string;
    landmark?: string | null;
    address?: string | null;
    postcode?: string | null;
    accuracyM?: number | null;
    sharedBy?: { name: string | null; image: string | null } | null;
    /** Only photos the owner made public. */
    photos?: { id: string; url: string }[];
};

const ROW = "flex items-start gap-3 border-b border-line py-3 last:border-0";
const LABEL = "w-24 shrink-0 font-mono text-2xs uppercase tracking-[0.12em] text-muted pt-0.5";

/** What the person who received a Locate link sees. */
export function SharedPinView({
    lat,
    lng,
    title,
    landmark,
    address,
    postcode,
    accuracyM,
    sharedBy,
    photos = [],
}: Props) {
    const coordsText = `${formatCoord(lat)}, ${formatCoord(lng)}`;

    return (
        <div className="flex min-h-full flex-1 flex-col">
            <main className="shell flex flex-1 flex-col gap-3 pb-4 sm:gap-5 sm:py-6">
                <div className="-mx-5 sm:mx-0">
                    <SharedPinMap
                        lat={lat}
                        lng={lng}
                        title={title}
                        photos={photos}
                    />
                </div>

                <section className="relative z-10 -mt-8 rounded-t-3xl rounded-b-card border border-line bg-elev p-4 shadow-[0_-12px_30px_rgba(0,0,0,0.18)] sm:mt-0 sm:rounded-card sm:p-6 sm:shadow-none">
                    <div
                        aria-hidden
                        className="mx-auto -mt-1 mb-3 h-1 w-10 rounded-full bg-line sm:hidden"
                    />
                    {sharedBy?.name ? (
                        <div className="flex items-center gap-2 text-[13px] text-muted">
                            <UserAvatar
                                src={sharedBy.image}
                                name={sharedBy.name}
                                size={22}
                            />
                            <span>
                                Shared by{" "}
                                <span className="font-medium text-body">
                                    {sharedBy.name}
                                </span>
                            </span>
                        </div>
                    ) : (
                        <p className="font-mono text-2xs uppercase tracking-[0.16em] text-muted">
                            Shared location
                        </p>
                    )}
                    <h1 className="mt-2 font-display text-2xl leading-tight text-body sm:text-3xl">
                        {title}
                    </h1>

                    <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-start">
                        {photos.length ? (
                            <PhotoGallery
                                photos={photos}
                                title={title}
                                variant="compact"
                                className="w-full sm:w-52 sm:shrink-0"
                            />
                        ) : null}

                        <dl className="min-w-0 flex-1 text-[14px]">
                            {landmark ? (
                                <div className={ROW}>
                                    <dt className={LABEL}>Landmark</dt>
                                    <dd className="min-w-0 flex-1 font-medium text-body">
                                        {landmark}
                                    </dd>
                                </div>
                            ) : null}
                            {postcode ? (
                                <div className={`${ROW} items-center`}>
                                    <dt className={LABEL}>Postcode</dt>
                                    <dd className="min-w-0 flex-1 font-mono text-lg font-semibold tracking-wide text-body">
                                        {postcode}
                                    </dd>
                                    <CopyButton value={postcode} label="Copy" />
                                </div>
                            ) : null}
                            {address ? (
                                <div className={ROW}>
                                    <dt className={LABEL}>Address</dt>
                                    <dd className="min-w-0 flex-1 whitespace-pre-wrap text-body">
                                        {address}
                                    </dd>
                                    <CopyButton value={address} label="Copy all" />
                                </div>
                            ) : null}
                            <div className={`${ROW} items-center`}>
                                <dt className={LABEL}>Lat / long</dt>
                                <dd className="min-w-0 flex-1 truncate font-mono text-[13px] text-body">
                                    {coordsText}
                                    {accuracyM != null ? (
                                        <span className="text-muted"> · ±{accuracyM}m</span>
                                    ) : null}
                                </dd>
                                <CopyButton value={coordsText} />
                            </div>
                        </dl>
                    </div>

                    <div className="mt-4 grid gap-2 sm:grid-cols-2">
                        <a
                            href={directionsUrl(lat, lng)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex h-12 items-center justify-center rounded-xl bg-brand-600 px-5 text-[15px] font-semibold text-white transition-transform active:scale-[0.99]"
                        >
                            Get directions
                        </a>
                        <a
                            href={googleMapsUrl(lat, lng)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex h-12 items-center justify-center rounded-xl border border-line bg-surface px-5 text-[15px] font-medium text-body transition-transform active:scale-[0.99]"
                        >
                            Open in Google Maps
                        </a>
                    </div>
                </section>

                <InlineAd pool={["banner", "responsive"]} />

                <section className="flex flex-col items-start gap-3 rounded-card border border-line bg-elev p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                    <div>
                        <p className="font-display text-lg text-body">
                            Send your own location in one tap
                        </p>
                        <p className="mt-0.5 text-[14px] text-muted">
                            Free with Locate — GPS pin, address and landmark,
                            shared straight to WhatsApp or Messenger.
                        </p>
                    </div>
                    <Link
                        href="/get-location"
                        className="inline-flex h-11 shrink-0 items-center rounded-xl border border-brand-500 px-4 text-sm font-semibold text-brand-ink"
                    >
                        Find my location
                    </Link>
                </section>
            </main>
            <SiteFooter />
        </div>
    );
}
