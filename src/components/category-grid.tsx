import { getTranslations } from "next-intl/server";
import { CATEGORY_ORDER, type CategoryId } from "@/lib/catalog";

function CategoryIcon({ id }: { id: CategoryId }) {
  const common = {
    width: 24,
    height: 24,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.5,
    "aria-hidden": true as const,
  };

  if (id === "humanoid") {
    return (
      <svg {...common}>
        <circle cx="12" cy="5" r="2.2" />
        <path strokeLinecap="round" d="M12 7.5v3.2M9 21l3-10.3L15 21M7.5 13.5h9" />
      </svg>
    );
  }
  if (id === "industrial") {
    return (
      <svg {...common}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M4 19h6M7 19V8.5L14 6v4.5L20 9v3" />
        <circle cx="20" cy="14.5" r="1.6" />
      </svg>
    );
  }
  if (id === "service") {
    return (
      <svg {...common}>
        <path strokeLinecap="round" d="M4 16.5h16M6.5 16.5V10l9-3v9.5" />
        <circle cx="15.5" cy="7" r="1.4" />
      </svg>
    );
  }
  if (id === "home") {
    return (
      <svg {...common}>
        <path strokeLinejoin="round" d="M4.5 11 12 5l7.5 6v8.5H4.5V11Z" />
        <path d="M10 19.5v-5h4v5" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <circle cx="12" cy="12" r="1.6" />
      <path strokeLinecap="round" d="M7 7l3.2 3.2M17 7l-3.2 3.2M7 17l3.2-3.2M17 17l-3.2-3.2" />
      <circle cx="5.2" cy="5.2" r="1.3" />
      <circle cx="18.8" cy="5.2" r="1.3" />
      <circle cx="5.2" cy="18.8" r="1.3" />
      <circle cx="18.8" cy="18.8" r="1.3" />
    </svg>
  );
}

export async function CategoryGrid() {
  const t = await getTranslations("categories");

  return (
    <section id="kategorien" className="scroll-mt-header py-12 sm:py-16 lg:py-[3.2rem]">
      <div className="wrap">
        <div className="mb-8 max-w-[36rem]">
          <h2 className="mb-3 font-display text-[clamp(var(--text-2xl),3vw,var(--text-3xl))] leading-snug font-semibold tracking-display">
            {t("title")}
          </h2>
          <p className="text-ink-secondary">{t("intro")}</p>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          {CATEGORY_ORDER.map((id) => (
            <a
              key={id}
              href="#warteliste"
              className={`flex min-h-[8.5rem] flex-col gap-3 rounded-lg border border-line bg-bg-glass p-5 text-inherit no-underline backdrop-blur-[12px] transition duration-default ease-out hover:-translate-y-0.5 hover:border-accent hover:bg-accent-muted lg:min-h-[11.5rem] ${id === "drone" ? "col-span-2 lg:col-span-1" : ""}`}
            >
              <span className="text-accent" aria-hidden="true">
                <CategoryIcon id={id} />
              </span>
              <h3 className="font-display text-lg font-semibold tracking-tight">{t(`items.${id}.title`)}</h3>
              <p className="text-[0.875rem] leading-body text-ink-secondary">{t(`items.${id}.text`)}</p>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
