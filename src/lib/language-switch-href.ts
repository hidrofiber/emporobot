export function languageSwitchHref(pathname: string, notFound: boolean) {
  if (notFound || pathname.includes("_not-found")) return "/";
  return pathname || "/";
}

export function pageMarksNotFound() {
  return typeof document !== "undefined" && document.querySelector("[data-not-found]") != null;
}
