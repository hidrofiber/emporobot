export function languageSwitchHref(pathname: string, notFound: boolean, search = "") {
  if (notFound || pathname.includes("_not-found")) return "/";
  const path = pathname || "/";
  const query = search.replace(/^\?/, "").trim();
  if (!query) return path;
  return `${path}?${query}`;
}

export function pageMarksNotFound() {
  return typeof document !== "undefined" && document.querySelector("[data-not-found]") != null;
}
