import { getTranslations } from "next-intl/server";

const steps = ["search", "read", "act"] as const;

export async function StepList() {
  const t = await getTranslations("steps");

  return (
    <section id="ablauf" className="scroll-mt-header py-12 sm:py-16 lg:py-[3.2rem]">
      <div className="wrap">
        <div className="mb-8 max-w-[36rem]">
          <h2 className="mb-3 font-display text-[clamp(var(--text-2xl),3vw,var(--text-3xl))] leading-snug font-semibold tracking-display">
            {t("title")}
          </h2>
          <p className="text-ink-secondary">{t("intro")}</p>
        </div>
        <ol className="grid grid-cols-1 gap-6 md:grid-cols-3 md:gap-8">
          {steps.map((id, index) => (
            <li key={id} className="relative pl-16 md:pt-10 md:pl-0">
              <span className="absolute top-0 left-0 font-display text-xl font-semibold tracking-tight text-accent md:left-0">
                {String(index + 1).padStart(2, "0")}
              </span>
              <h3 className="mb-2 font-display text-xl font-semibold">{t(`items.${id}.title`)}</h3>
              <p className="text-[0.875rem] leading-body text-ink-secondary">{t(`items.${id}.text`)}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
