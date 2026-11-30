const BOT_TOKENS = [
  "googlebot",
  "bingbot",
  "duckduckbot",
  "baiduspider",
  "yandexbot",
  "applebot",
  "petalbot",
  "bytespider",
  "ahrefs",
  "semrush",
  "dotbot",
  "mj12bot",
  "gptbot",
  "claudebot",
  "amazonbot",
  "facebookexternalhit",
  "linkedinbot",
  "embedly",
  "slackbot",
  "telegrambot",
  "discordbot",
  "twitterbot",
  "redditbot",
  "google-inspectiontool",
  "storebot",
  "bingpreview",
  "uptimerobot",
  "pingdom",
  "lighthouse",
  "headlesschrome",
  "phantomjs",
  "scrapy",
  "python-requests",
  "go-http-client",
  "curl/",
  "wget/",
  "httpclient",
  "crawler",
  "spider",
  "slurp",
];

/** Leerer User-Agent ist kein Bot. „robot“ zählt nicht, „Googlebot“ schon. */
export function isBotUserAgent(userAgent: string): boolean {
  const value = userAgent.trim().toLowerCase();
  if (!value || value.includes("cubot")) return false;
  if (BOT_TOKENS.some((token) => value.includes(token))) return true;
  return /(?:^|[^a-z])bot(?:[^a-z]|$)/.test(value);
}
