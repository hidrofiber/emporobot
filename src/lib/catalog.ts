export const CATEGORY_ORDER = [
  "humanoid",
  "industrial",
  "service",
  "home",
  "drone",
] as const;

export const TRUST_ORDER = ["vetted", "secure", "worldwide"] as const;

export type CategoryId = (typeof CATEGORY_ORDER)[number];
export type TrustId = (typeof TRUST_ORDER)[number];
