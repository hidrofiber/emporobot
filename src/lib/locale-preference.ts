import { routing, type Locale, isLocale } from "@/i18n/routing";
import { getBasePath } from "@/lib/site";

export function preferredLocale(languages: readonly string[]): Locale {
  for (const language of languages) {
    const base = language.trim().toLowerCase().split("-")[0] ?? "";
    if (isLocale(base)) return base;
  }
  return routing.defaultLocale;
}

export function localeHref(locale: Locale, basePath = getBasePath()) {
  const prefix = basePath.replace(/\/$/, "");
  return `${prefix}/${locale}/`;
}

export function localeRedirectScript(basePath = getBasePath()) {
  const prefix = JSON.stringify(basePath.replace(/\/$/, ""));
  const supported = JSON.stringify([...routing.locales]);
  const fallback = JSON.stringify(routing.defaultLocale);

  return `!function(){var supported=${supported};var fallback=${fallback};var list=navigator.languages&&navigator.languages.length?navigator.languages:[navigator.language||fallback];var chosen=fallback;for(var i=0;i<list.length;i++){var base=String(list[i]||"").toLowerCase().split("-")[0];if(supported.indexOf(base)!==-1){chosen=base;break;}}var target=${prefix}+"/"+chosen+"/";if(location.pathname.replace(/\\/$/,"")!==target.replace(/\\/$/,"")){location.replace(target+location.search+location.hash);}}();`;
}
