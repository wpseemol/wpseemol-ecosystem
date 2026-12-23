import { FAQ, LOCATE_URL, PORTFOLIO_URL } from "@/lib/seo";

const faqJsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "@id": `${LOCATE_URL}/#faq`,
  mainEntity: FAQ.map((f) => ({
    "@type": "Question",
    name: f.q,
    acceptedAnswer: { "@type": "Answer", text: f.a },
  })),
};

export function LocateFaq() {
  return (
    <section
      className="shell px-3 pt-4 pb-8 sm:px-6 sm:pb-12 xl:px-10"
      aria-labelledby="locate-faq-heading"
    >
      <div className="mx-auto max-w-3xl">
        <div className="text-center">
          <p className="font-mono text-2xs uppercase tracking-[0.18em] text-brand-ink">
            FAQ
          </p>
          <h2
            id="locate-faq-heading"
            className="mt-2 font-display text-2xl leading-tight text-body sm:text-4xl"
          >
            Find my location — questions
          </h2>
        </div>
        <div className="mt-8 flex flex-col gap-2.5">
          {FAQ.map((f, i) => (
            <details
              key={f.q}
              open={i === 0}
              className="group rounded-2xl border border-line bg-elev px-4 transition-colors open:border-brand-500/40 sm:px-5"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 font-semibold text-body [&::-webkit-details-marker]:hidden">
                {f.q}
                <span
                  aria-hidden
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-surface text-muted transition-transform duration-300 group-open:rotate-45 group-open:bg-brand-500/15 group-open:text-brand-ink"
                >
                  <svg viewBox="0 0 24 24" width={16} height={16} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round">
                    <path d="M12 5v14M5 12h14" />
                  </svg>
                </span>
              </summary>
              <p className="-mt-1 pb-4 text-[14px] leading-relaxed text-muted">{f.a}</p>
            </details>
          ))}
        </div>
        <p className="mt-6 text-center text-[13px] text-muted">
          Locate is a free tool by{" "}
          <a
            href={PORTFOLIO_URL}
            rel="author"
            className="text-brand-ink underline-offset-2 hover:underline"
          >
            Seemol Chakroborti (wpseemol)
          </a>
          , full-stack web developer.
        </p>
      </div>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />
    </section>
  );
}
