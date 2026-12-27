import Link from "next/link";
import type { ComponentType } from "react";
import { FlairButton } from "./flair-button";
import {
    ArrowRightIcon,
    BookmarkPinIcon,
    CameraIcon,
    CheckIcon,
    CopyIcon,
    CrosshairIcon,
    GlobeIcon,
    HandTapIcon,
    HouseIcon,
    MapPinIcon,
    PhoneIcon,
    ShieldIcon,
    UsersIcon,
} from "./home-icons";
import { LocateFaq } from "./locate-faq";
import { LocateHeroPreview } from "./locate-hero-preview";
import { SiteFooter } from "./site-footer";

type IconType = ComponentType<{ size?: number; className?: string }>;

/** Tint per feature — mid-tone hues read on both light and dark themes. */
const TONES = {
    blue: "bg-blue-500/12 text-blue-500 ring-blue-500/25",
    emerald: "bg-emerald-500/12 text-emerald-500 ring-emerald-500/25",
    violet: "bg-violet-500/12 text-violet-500 ring-violet-500/25",
    amber: "bg-amber-500/12 text-amber-500 ring-amber-500/25",
    rose: "bg-rose-500/12 text-rose-500 ring-rose-500/25",
    cyan: "bg-cyan-500/12 text-cyan-500 ring-cyan-500/25",
} as const;

type Feature = {
    icon: IconType;
    tone: keyof typeof TONES;
    title: string;
    body: string;
    href?: string;
    badge?: string;
};

const FEATURES: Feature[] = [
    {
        icon: MapPinIcon,
        tone: "blue",
        title: "Your spot on the map",
        body: "See exactly where you are on an OpenStreetMap map. Drag the pin if GPS is a little off.",
    },
    {
        icon: CrosshairIcon,
        tone: "emerald",
        title: "GPS latitude & longitude",
        body: "Precise lat / long with accuracy in metres, ready to copy or share.",
    },
    {
        icon: HouseIcon,
        tone: "violet",
        title: "Full street address",
        body: "Road, area, city, postcode and country filled in for you from your coordinates.",
    },
    {
        icon: CopyIcon,
        tone: "emerald",
        title: "Find my postcode",
        body: "Some checkout forms only ask for a postcode. Locate finds your current one and highlights it so you can copy it in one tap.",
        href: "/get-location?go=1#postcode",
        badge: "New",
    },
    {
        icon: CopyIcon,
        tone: "amber",
        title: "One-tap copy for checkout",
        body: "Copy one field or the whole address straight into delivery and checkout forms.",
    },
    {
        icon: BookmarkPinIcon,
        tone: "rose",
        title: "Save places with a landmark",
        body: "Home, school, work — keep the exact pin with your own directions, like “blue gate, 3rd floor”.",
        href: "/places",
        badge: "New",
    },
    {
        icon: UsersIcon,
        tone: "cyan",
        title: "Send to friends, with photos",
        body: "Share to WhatsApp or Messenger, or send it to a friend on Locate — photos only if you allow.",
        href: "/places",
        badge: "New",
    },
];

const STEPS: { icon: IconType; title: string; body: string }[] = [
    {
        icon: HandTapIcon,
        title: "Tap “Get my location”",
        body: "Open the tool — no app to install, no account needed.",
    },
    {
        icon: CrosshairIcon,
        title: "Allow location access",
        body: "Your browser shares your position once. Drag the pin to fine-tune.",
    },
    {
        icon: CopyIcon,
        title: "Copy or share",
        body: "Copy the address into any form, or send the pin in one tap.",
    },
];

const TRUST: { icon: IconType; label: string }[] = [
    { icon: ShieldIcon, label: "Private — not stored" },
    { icon: PhoneIcon, label: "Any phone or browser" },
    { icon: GlobeIcon, label: "OpenStreetMap data" },
];

const HERO_PILLS: { icon: IconType; label: string }[] = [
    { icon: MapPinIcon, label: "Live map pin" },
    { icon: CrosshairIcon, label: "GPS lat / long" },
    { icon: HouseIcon, label: "Street · Area · Postcode" },
    { icon: CopyIcon, label: "Current postcode" },
    { icon: CopyIcon, label: "1-tap copy" },
];

function SectionHeading({
    id,
    eyebrow,
    title,
    lead,
}: {
    id: string;
    eyebrow: string;
    title: string;
    lead?: string;
}) {
    return (
        <div className="mx-auto max-w-2xl text-center">
            <p className="font-mono text-2xs uppercase tracking-[0.18em] text-brand-ink">{eyebrow}</p>
            <h2 id={id} className="mt-2 font-display text-2xl leading-tight text-balance text-body sm:text-4xl">
                {title}
            </h2>
            {lead ? <p className="mt-3 text-[15px] text-muted sm:text-base">{lead}</p> : null}
        </div>
    );
}

/** Dotted grid that fades out toward the edges. */
function DotGrid({ className = "" }: { className?: string }) {
    return (
        <div
            aria-hidden
            className={`pointer-events-none absolute inset-0 opacity-70 ${className}`}
            style={{
                backgroundImage: "radial-gradient(var(--c-line) 1px, transparent 1px)",
                backgroundSize: "22px 22px",
                maskImage: "radial-gradient(ellipse at 30% 40%, black 20%, transparent 70%)",
                WebkitMaskImage: "radial-gradient(ellipse at 30% 40%, black 20%, transparent 70%)",
            }}
        />
    );
}

function Hero() {
    return (
        <section className="relative isolate overflow-hidden rounded-card border border-line bg-elev p-4 sm:p-8 lg:p-10">
            <div aria-hidden className="pointer-events-none absolute -top-40 -left-32 -z-10 h-112 w-md rounded-full bg-brand-500/20 blur-3xl" />
            <div aria-hidden className="pointer-events-none absolute -right-24 -bottom-40 -z-10 h-96 w-96 rounded-full bg-cyan-500/12 blur-3xl" />
            <DotGrid className="-z-10" />

            <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-[minmax(0,1.08fr)_minmax(22rem,0.92fr)] lg:gap-8 xl:gap-12">
                <div className="min-w-0">
                    <p className="inline-flex items-center gap-2 rounded-full border border-line bg-surface/80 px-3 py-1 text-[12px] text-muted backdrop-blur">
                        <span className="relative flex h-2 w-2">
                            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-60 motion-reduce:animate-none" />
                            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                        </span>
                        Free location finder · no sign-up
                    </p>
                    <h1 className="mt-4 max-w-2xl font-display text-[2rem] leading-[1.05] tracking-tight text-body sm:text-5xl xl:text-[3.5rem]">
                        Find your current location,{" "}
                        <span className="bg-linear-to-r from-brand-500 via-cyan-500 to-emerald-500 bg-clip-text text-transparent">
                            postcode, lat / long &amp; address
                        </span>
                    </h1>
                    <p className="mt-4 max-w-prose text-[15px] leading-relaxed text-muted sm:text-base">
                        Not sure what to type on a checkout or delivery form? Locate reads your GPS
                        position, shows it on the map, and turns it into a ready-to-copy address —
                        including your current postcode — in seconds.
                    </p>

                    <ul className="mt-5 flex flex-wrap gap-2">
                        {HERO_PILLS.map(({ icon: I, label }) => (
                            <li
                                key={label}
                                className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface/80 px-3 py-1.5 text-[12px] text-body"
                            >
                                <I size={14} className="text-brand-ink" />
                                {label}
                            </li>
                        ))}
                    </ul>

                    <div className="mt-7 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-3">
                        <FlairButton href="/get-location" variant="primary" className="h-12 px-6! py-0!">
                            <CrosshairIcon size={18} />
                            Get my location
                        </FlairButton>
                        <FlairButton href="/get-location?go=1#postcode" variant="ghost" className="h-12 px-6! py-0!">
                            Find my postcode
                        </FlairButton>
                        <a
                            href="#how-it-works"
                            className="group inline-flex h-12 items-center justify-center gap-1.5 rounded-xl border border-line bg-surface/80 px-5 text-sm font-medium text-body transition-colors hover:border-brand-500/50 hover:text-brand-ink"
                        >
                            How it works
                            <ArrowRightIcon size={16} className="transition-transform group-hover:translate-x-0.5" />
                        </a>
                    </div>

                    <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-muted">
                        {TRUST.map(({ icon: I, label }) => (
                            <li key={label} className="inline-flex items-center gap-1.5">
                                <I size={16} className="text-emerald-500" />
                                {label}
                            </li>
                        ))}
                    </ul>
                </div>

                <LocateHeroPreview />
            </div>
        </section>
    );
}

function FeatureCard({ f }: { f: Feature }) {
    const I = f.icon;
    const inner = (
        <>
            <div className="flex items-start justify-between gap-3">
                <span className={`grid h-12 w-12 place-items-center rounded-2xl ring-1 ${TONES[f.tone]}`}>
                    <I size={24} />
                </span>
                {f.badge ? (
                    <span className="rounded-full bg-brand-600 px-2 py-0.5 text-2xs font-semibold text-white">
                        {f.badge}
                    </span>
                ) : null}
            </div>
            <h3 className="mt-4 font-display text-lg leading-tight text-body">{f.title}</h3>
            <p className="mt-1.5 text-[14px] leading-relaxed text-muted">{f.body}</p>
            {f.href ? (
                <span className="mt-3 inline-flex items-center gap-1 text-[13px] font-semibold text-brand-ink">
                    Try it
                    <ArrowRightIcon size={14} className="transition-transform group-hover:translate-x-0.5" />
                </span>
            ) : null}
        </>
    );
    const cls =
        "group relative block h-full rounded-card border border-line bg-elev p-5 transition-all duration-300 ease-(--ease-fluid) hover:-translate-y-0.5 hover:border-brand-500/40 hover:shadow-[0_16px_40px_-20px_rgba(27,99,255,0.45)] motion-reduce:transition-none motion-reduce:hover:translate-y-0 sm:p-6";
    return (
        <li>
            {f.href ? (
                <Link href={f.href} className={cls}>
                    {inner}
                </Link>
            ) : (
                <div className={cls}>{inner}</div>
            )}
        </li>
    );
}

function Steps() {
    return (
        <section id="how-it-works" aria-labelledby="locate-steps-heading" className="scroll-mt-20 py-4 sm:py-8">
            <SectionHeading
                id="locate-steps-heading"
                eyebrow="How it works"
                title="Three taps to your address"
            />
            <div className="relative mt-8">
            <div
                aria-hidden
                className="absolute top-8 right-[16.6%] left-[16.6%] hidden border-t-2 border-dashed border-line sm:block"
            />
            <ol className="relative grid gap-4 sm:grid-cols-3 sm:gap-6">
                {STEPS.map(({ icon: I, title, body }, i) => (
                    <li key={title} className="relative flex gap-4 rounded-card border border-line bg-elev p-4 sm:flex-col sm:items-center sm:border-0 sm:bg-transparent sm:p-0 sm:text-center">
                        <span className="relative grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-linear-to-br from-brand-500 to-brand-700 text-white shadow-[0_12px_30px_-10px_rgba(27,99,255,0.7)]">
                            <I size={28} />
                            <span className="absolute -top-2 -right-2 grid h-6 w-6 place-items-center rounded-full border-2 border-elev bg-emerald-500 text-2xs font-bold text-white">
                                {i + 1}
                            </span>
                        </span>
                        <div className="min-w-0 sm:mt-4">
                            <p className="font-display text-lg leading-tight text-body">{title}</p>
                            <p className="mt-1 text-[14px] leading-relaxed text-muted sm:mx-auto sm:max-w-xs">{body}</p>
                        </div>
                    </li>
                ))}
            </ol>
            </div>
        </section>
    );
}

/** Mock of a saved place card — illustrates the Save & share flow. */
function SavedPlaceMock() {
    return (
        <div className="relative mx-auto w-full max-w-sm">
            <div aria-hidden className="absolute -inset-6 -z-10 rounded-4xl bg-linear-to-br from-rose-500/15 via-brand-500/10 to-cyan-500/15 blur-2xl" />
            <div className="rounded-card border border-line bg-elev p-4 shadow-[0_30px_60px_-30px_rgba(0,0,0,0.5)]">
                <div className="relative aspect-4/3 overflow-hidden rounded-xl bg-linear-to-br from-brand-600 via-brand-800 to-brand-950">
                    <DotGrid />
                    <div className="absolute inset-0 grid place-items-center">
                        <span className="grid h-14 w-14 place-items-center rounded-full bg-white/15 text-white ring-8 ring-white/10 backdrop-blur">
                            <MapPinIcon size={28} />
                        </span>
                    </div>
                    <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-md bg-black/60 px-2 py-1 text-2xs text-white">
                        <CameraIcon size={13} /> 3 photos
                    </span>
                </div>
                <div className="mt-3 flex items-start gap-3">
                    <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ring-1 ${TONES.rose}`}>
                        <HouseIcon size={20} />
                    </span>
                    <div className="min-w-0">
                        <p className="font-display text-lg leading-tight text-body">My home</p>
                        <p className="text-[13px] text-muted">Blue gate, opposite the mosque · 3rd floor</p>
                    </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 px-2.5 py-1 text-[12px] font-medium text-emerald-500">
                        <CheckIcon size={13} /> Sent to Ava
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-brand-500/12 px-2.5 py-1 text-[12px] font-medium text-brand-ink">
                        <CameraIcon size={13} /> Photos on
                    </span>
                </div>
            </div>
            <div className="absolute -right-2 -bottom-5 flex items-center gap-2 rounded-2xl border border-line bg-elev px-3 py-2 shadow-xl sm:-right-8">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-cyan-500/15 text-[13px] font-bold text-cyan-500">A</span>
                <div className="text-[12px] leading-tight">
                    <p className="font-semibold text-body">Ava opened your place</p>
                    <p className="text-muted">just now</p>
                </div>
            </div>
        </div>
    );
}

function SaveShareSpotlight() {
    const points = [
        "Save the exact pin with your own landmark",
        "Add up to 6 photos — gate, building, street sign",
        "Send to WhatsApp, Messenger or a friend on Locate",
        "Photos stay private until you switch them on",
    ];
    return (
        <section aria-labelledby="locate-save-heading" className="relative isolate overflow-hidden rounded-card border border-line bg-elev p-5 sm:p-8 lg:p-12">
            <DotGrid className="-z-10 opacity-40" />
            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-2 lg:gap-12">
                <div className="min-w-0">
                    <p className="font-mono text-2xs uppercase tracking-[0.18em] text-brand-ink">Save &amp; share</p>
                    <h2 id="locate-save-heading" className="mt-2 font-display text-2xl leading-tight text-body sm:text-4xl">
                        Map can&apos;t find your home? Save it yourself.
                    </h2>
                    <p className="mt-3 max-w-prose text-[15px] text-muted sm:text-base">
                        Keep home, school or shop as a saved place and share it whenever someone
                        asks “where are you?”.
                    </p>
                    <ul className="mt-5 space-y-2.5">
                        {points.map((p) => (
                            <li key={p} className="flex items-start gap-2.5 text-[15px] text-body">
                                <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-emerald-500/15 text-emerald-500">
                                    <CheckIcon size={13} strokeWidth={2.6} />
                                </span>
                                {p}
                            </li>
                        ))}
                    </ul>
                    <div className="mt-7 flex flex-col gap-2.5 sm:flex-row sm:gap-3">
                        <FlairButton href="/get-location" variant="primary" className="h-12 px-6! py-0!">
                            <BookmarkPinIcon size={18} />
                            Save a place
                        </FlairButton>
                        <Link
                            href="/places"
                            className="inline-flex h-12 items-center justify-center rounded-xl border border-line bg-surface px-5 text-sm font-medium text-body transition-colors hover:border-brand-500/50 hover:text-brand-ink"
                        >
                            Open saved places
                        </Link>
                    </div>
                </div>
                <div className="pb-6 lg:pb-0">
                    <SavedPlaceMock />
                </div>
            </div>
        </section>
    );
}

function FinalCta() {
    return (
        <section className="relative isolate overflow-hidden rounded-card bg-linear-to-br from-brand-600 via-brand-700 to-brand-900 px-5 py-10 text-center text-white sm:px-10 sm:py-14">
            <div
                aria-hidden
                className="pointer-events-none absolute inset-0 -z-10 opacity-25"
                style={{
                    backgroundImage: "radial-gradient(rgba(255,255,255,0.5) 1px, transparent 1px)",
                    backgroundSize: "20px 20px",
                }}
            />
            <div aria-hidden className="pointer-events-none absolute -top-24 left-1/2 -z-10 h-64 w-64 -translate-x-1/2 rounded-full bg-cyan-400/30 blur-3xl" />
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-white/15 ring-1 ring-white/25">
                <MapPinIcon size={28} />
            </span>
            <h2 className="mt-4 font-display text-2xl leading-tight sm:text-4xl">Where are you right now?</h2>
            <p className="mx-auto mt-2 max-w-md text-[15px] text-white/80">
                Get your GPS pin and a ready-to-copy address in seconds. Free, forever.
            </p>
            <Link
                href="/get-location"
                className="mt-6 inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-white px-6 text-[15px] font-semibold text-brand-700 shadow-lg transition-transform hover:-translate-y-0.5 active:translate-y-0 motion-reduce:transition-none"
            >
                <CrosshairIcon size={18} />
                Get my location
            </Link>
        </section>
    );
}

export function LocateHome() {
    return (
        <div className="flex min-h-full flex-1 flex-col">
            <main className="shell flex flex-1 flex-col gap-8 py-4 sm:gap-12 sm:py-8">
                <Hero />

                <section
                    aria-labelledby="locate-postcode-heading"
                    className="rounded-card border border-brand-500/35 bg-brand-500/10 p-4 sm:p-6"
                >
                    <p className="font-mono text-2xs uppercase tracking-[0.18em] text-brand-ink">
                        Current postcode
                    </p>
                    <h2
                        id="locate-postcode-heading"
                        className="mt-2 font-display text-2xl leading-tight text-body sm:text-3xl"
                    >
                        Form only wants a postcode? Get yours now.
                    </h2>
                    <p className="mt-2 max-w-prose text-[15px] text-muted">
                        Some checkout and delivery forms only ask for a PIN / ZIP / postcode.
                        Tap once, allow location, and Locate highlights your current postcode
                        with a big copy button — easy on a phone.
                    </p>
                    <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
                        <FlairButton
                            href="/get-location?go=1#postcode"
                            variant="primary"
                            className="h-12 px-6! py-0!"
                        >
                            Find my postcode
                        </FlairButton>
                    </div>
                </section>

                <section aria-labelledby="locate-features-heading">
                    <SectionHeading
                        id="locate-features-heading"
                        eyebrow="What you get"
                        title="Everything to tell someone where you are"
                        lead="From a precise GPS pin to a saved place your friends can open — all in one free tool."
                    />
                    <ul className="mt-8 grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
                        {FEATURES.map((f) => (
                            <FeatureCard key={f.title} f={f} />
                        ))}
                    </ul>
                </section>

                <Steps />

                <SaveShareSpotlight />

                <FinalCta />
            </main>

            <LocateFaq />

            <SiteFooter />
        </div>
    );
}
