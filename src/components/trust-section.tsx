import { getTranslations } from "next-intl/server";

const items = ["grades", "report", "sellers"] as const;

function TrustIcon({ id }: { id: (typeof items)[number] }) {
  const common = {
    width: 18,
    height: 18,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.7,
    "aria-hidden": true as const,
  };
  if (id === "grades") {
    return (
      <svg {...common}>
        <path strokeLinecap="round" d="M5 8h14M5 12h10M5 16h7" />
      </svg>
    );
  }
  if (id === "report") {
    return (
      <svg {...common}>
        <path strokeLinejoin="round" d="M7 3.5h7.5L19 8v12.5H7V3.5Z" />
        <path strokeLinecap="round" d="M14.5 3.5V8H19M9.5 13h5M9.5 16.5h5" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <circle cx="12" cy="9" r="3" />
      <path strokeLinecap="round" d="M6 19c1.2-2.6 3.3-4 6-4s4.8 1.4 6 4" />
      <circle cx="12" cy="12" r="9" />
    </svg>
  );
}

export async function TrustSection() {
  const t = await getTranslations("trust");

  return (
    <section id="vertrauen" className="scroll-mt-header py-12 sm:py-16 lg:py-[3.2rem]">
      <div className="wrap">
        <div className="mb-8 max-w-[36rem]">
          <h2 className="mb-3 font-display text-[clamp(var(--text-2xl),3vw,var(--text-3xl))] leading-snug font-semibold tracking-display">
            {t("title")}
          </h2>
          <p className="text-ink-secondary">{t("intro")}</p>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {items.map((id) => (
            <article key={id} className="rounded-lg border border-line bg-bg-elevated p-6">
              <div className="mb-4 grid size-9 place-items-center rounded-sm border border-line bg-accent-muted text-accent" aria-hidden="true">
                <TrustIcon id={id} />
              </div>
              <h3 className="mb-2 font-display text-xl font-semibold">{t(`items.${id}.title`)}</h3>
              <p className="text-[0.875rem] leading-body text-ink-secondary">{t(`items.${id}.text`)}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
