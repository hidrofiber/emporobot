/** Live mode hides the sample mark except on the example catalogue. */
export function showFooterSampleMark(live: boolean, pathname: string) {
  if (!live) return true;
  const path = pathname.split(/[?#]/)[0] ?? "";
  return path.split("/").includes("beispiele");
}