import { FROM_ADDRESS, IONOS_SMTP_HOST, SMTP_PORT } from "./constants";

export type EnvRead = (name: string) => string | undefined;

export type SmtpSettings = {
  host: typeof IONOS_SMTP_HOST;
  port: typeof SMTP_PORT;
  user: string;
  pass: string;
  from: typeof FROM_ADDRESS;
  siteUrl: string;
};

/** Serverseitig aus. Nur der exakte Wert 1 schaltet die Warteliste an. */
export function doiEnabled(read: EnvRead): boolean {
  return read("WAITLIST_DOI_ENABLED") === "1";
}

/**
 * Mail nur über SMTPS an smtp.ionos.de:465 und nur mit gesetztem Versand-Flag.
 * Port 25 und 587 bleiben zu. Ohne vollständige Werte wird nichts gesendet.
 */
export function smtpSettings(read: EnvRead): SmtpSettings | null {
  if (read("WAITLIST_SMTP_ENABLED") !== "1") return null;
  const host = read("SMTP_HOST")?.trim() ?? "";
  const port = Number(read("SMTP_PORT")?.trim());
  const user = read("SMTP_USER")?.trim() ?? "";
  const pass = read("SMTP_PASS") ?? "";
  const siteUrl = publicSiteUrl(read("SITE_URL"));
  if (host !== IONOS_SMTP_HOST || port !== SMTP_PORT) return null;
  if (!user || pass.trim() === "") return null;
  if (hasLineBreak(user) || hasLineBreak(pass)) return null;
  if (!siteUrl) return null;
  return { host: IONOS_SMTP_HOST, port: SMTP_PORT, user, pass, from: FROM_ADDRESS, siteUrl };
}

export function publicSiteUrl(value: string | undefined): string | null {
  const trimmed = value?.trim().replace(/\/$/, "") ?? "";
  if (!/^https:\/\/[A-Za-z0-9.-]+(?::\d+)?(?:\/[A-Za-z0-9._~/-]*)?$/.test(trimmed)) return null;
  return trimmed;
}

function hasLineBreak(value: string) {
  return value.includes("\r") || value.includes("\n");
}
