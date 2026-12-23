import { FlairButton } from "./flair-button";
import { LocateFaq } from "./locate-faq";
import { LocateHeroPreview } from "./locate-hero-preview";
import { SiteFooter } from "./site-footer";

const FEATURES = [
    {
        title: "Your spot on the map",
        body: "See exactly where you are on an OpenStreetMap map. Drag the pin if GPS is a little off.",
    },
    {
        title: "GPS latitude & longitude",
        body: "Get precise lat / long coordinates with accuracy in metres, ready to copy or share.",
    },
    {
        title: "Full street address",
        body: "Road, area, city, postcode and country are filled in for you from your coordinates.",
    },
    {
        title: "One-tap copy for checkout",
        body: "Copy any single field or the whole address straight into delivery and checkout forms.",
    },
];

const STEPS = [
    {
        title: "Open Get location",
        body: "Tap the button below to open the location tool.",
    },
    {
        title: "Allow location access",
        body: "Tap “Use my location” and let your browser share your position.",
    },
    {
        title: "Copy your address",
        body: "Check the pin, then copy the fields into any form you need.",
    },
];

export function LocateHome() {
    return (
        <div className="flex min-h-full flex-1 flex-col">
            <main className="shell flex flex-1 flex-col gap-4 px-3 py-4 sm:gap-6 sm:px-6 sm:py-8 xl:px-10">
                <section className="rounded-card border border-line bg-elev p-4 sm:p-8 lg:p-10">
                    <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-[minmax(0,1.08fr)_minmax(22rem,0.92fr)] lg:gap-8 xl:gap-12">
                        <div className="min-w-0">
                            <p className="font-mono text-2xs uppercase tracking-[0.16em] text-muted">
                                Free location finder
                            </p>
                            <h1 className="mt-2 max-w-2xl font-display text-[1.9rem] leading-[1.05] text-body sm:text-5xl">
                                Find your current location, lat / long &amp;
                                address
                            </h1>
                            <p className="mt-3 max-w-prose text-[15px] text-muted sm:text-base">
                                Not sure what to type on a checkout or delivery
                                form? Locate reads your GPS position, shows it
                                on the map, and turns it into a ready-to-copy
                                address. No install, no sign-up.
                            </p>

                            <ul className="mt-4 flex flex-wrap gap-2 text-xs text-muted">
                                {[
                                    "Live map pin",
                                    "GPS lat / long",
                                    "Street · Area · Postcode",
                                    "1-tap copy",
                                ].map((pill) => (
                                    <li
                                        key={pill}
                                        className="rounded-full border border-line bg-surface px-3 py-1 font-mono text-[11px]"
                                    >
                                        {pill}
                                    </li>
                                ))}
                            </ul>

                            <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
                                <FlairButton
                                    href="/get-location"
                                    variant="primary"
                                    className="h-12 px-6! py-0!"
                                >
                                    Get my location
                                </FlairButton>
                                <a
                                    href="#how-it-works"
                                    className="inline-flex h-12 items-center justify-center rounded-xl border border-line bg-surface px-5 text-sm font-medium text-muted transition-colors hover:text-brand-ink"
                                >
                                    How it works
                                </a>
                            </div>
                        </div>

                        <LocateHeroPreview />
                    </div>
                </section>

                <section aria-labelledby="locate-features-heading">
                    <h2
                        id="locate-features-heading"
                        className="sr-only"
                    >
                        What Locate gives you
                    </h2>
                    <ul className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
                        {FEATURES.map((f) => (
                            <li
                                key={f.title}
                                className="rounded-card border border-line bg-elev p-4 sm:p-5"
                            >
                                <h3 className="font-display text-lg leading-tight text-body">
                                    {f.title}
                                </h3>
                                <p className="mt-1.5 text-[14px] leading-relaxed text-muted">
                                    {f.body}
                                </p>
                            </li>
                        ))}
                    </ul>
                </section>

                <section
                    id="how-it-works"
                    aria-labelledby="locate-steps-heading"
                    className="scroll-mt-20 rounded-card border border-line bg-elev p-5 sm:p-6"
                >
                    <h2
                        id="locate-steps-heading"
                        className="font-display text-xl leading-tight text-body sm:text-2xl"
                    >
                        How it works
                    </h2>
                    <ol className="mt-4 grid gap-3 sm:grid-cols-3 sm:gap-4">
                        {STEPS.map((s, i) => (
                            <li
                                key={s.title}
                                className="rounded-xl border border-line bg-surface p-4"
                            >
                                <p className="font-mono text-2xs uppercase tracking-[0.14em] text-brand-ink">
                                    Step {i + 1}
                                </p>
                                <p className="mt-1 font-semibold text-body">
                                    {s.title}
                                </p>
                                <p className="mt-1 text-[14px] leading-relaxed text-muted">
                                    {s.body}
                                </p>
                            </li>
                        ))}
                    </ol>
                    <FlairButton
                        href="/get-location"
                        variant="primary"
                        className="mt-5 h-12 px-6! py-0!"
                    >
                        Get my location
                    </FlairButton>
                </section>
            </main>

            <LocateFaq />

            <SiteFooter />
        </div>
    );
}
