import { getTranslations } from "next-intl/server";

const points = ["grades", "report", "sellers"] as const;

export async function Hero() {
  const t = await getTranslations("hero");

  return (
    <section className="py-10 sm:py-16 sm:pb-20 lg:py-[3.2rem] lg:pb-16">
      <div className="wrap grid items-center gap-10 lg:grid-cols-[minmax(0,1.1fr)_minmax(18rem,0.9fr)] lg:gap-16">
        <div className="min-w-0">
          <p className="mb-5 font-display text-xs font-medium tracking-overline text-accent uppercase">
            {t("kicker")}
          </p>
          <h1 className="mb-6 max-w-[18ch] font-display text-[clamp(var(--text-3xl),6vw,var(--text-5xl))] leading-tight font-semibold tracking-display">
            {t("title")}
          </h1>
          <p className="mb-8 max-w-[38rem] text-lg text-ink-secondary">{t("lead")}</p>
          <div className="flex flex-wrap gap-3">
            <a
              href="#warteliste"
              className="inline-flex min-h-11 items-center justify-center rounded-full bg-accent px-[1.15rem] py-[0.65rem] font-display text-sm font-medium tracking-[0.01em] text-accent-ink no-underline transition-colors duration-fast ease-out hover:bg-accent-hover hover:text-accent-ink active:bg-accent-active"
            >
              {t("find")}
            </a>
            <a
              href="#warteliste"
              className="inline-flex min-h-11 items-center justify-center rounded-full border border-line-strong bg-transparent px-[1.15rem] py-[0.65rem] font-display text-sm font-medium tracking-[0.01em] text-ink no-underline transition-colors duration-fast ease-out hover:border-accent hover:bg-accent-muted"
            >
              {t("list")}
            </a>
          </div>
        </div>
        <aside
          className="hero-panel relative hidden overflow-hidden rounded-xl border border-line bg-bg-glass p-6 shadow-sm backdrop-blur-[16px] lg:block"
          aria-label={t("panelLabel")}
        >
          <ol className="relative z-[1] grid gap-5">
            {points.map((id, index) => (
              <li key={id}>
                <span className="mb-2 block font-display text-xs font-medium tracking-overline text-accent uppercase">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <h2 className="mb-1 font-display text-md font-semibold tracking-tight">{t(`points.${id}.title`)}</h2>
                <p className="text-[0.875rem] leading-body text-ink-secondary">{t(`points.${id}.text`)}</p>
              </li>
            ))}
          </ol>
        </aside>
      </div>
    </section>
  );
}
