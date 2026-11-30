export function actionLink(
  siteUrl: string,
  locale: "de" | "en",
  action: "confirm" | "unsubscribe",
  token: string,
): string {
  return `${siteUrl}/${locale}/waitlist/${action}/?token=${encodeURIComponent(token)}`;
}
