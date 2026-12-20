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
      <div className="rounded-card border border-line bg-elev p-4 sm:p-6">
        <h2
          id="locate-faq-heading"
          className="font-display text-xl leading-tight text-body sm:text-2xl"
        >
          Find my location — questions
        </h2>
        <dl className="mt-4 border-t border-line">
          {FAQ.map((f) => (
            <div key={f.q} className="border-b border-line py-3.5">
              <dt className="font-semibold text-body">{f.q}</dt>
              <dd className="mt-1 text-[14px] leading-relaxed text-muted">{f.a}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-[13px] text-muted">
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
