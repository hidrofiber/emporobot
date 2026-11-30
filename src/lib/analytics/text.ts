const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;

export function maskEmails(value: string): string {
  return value.replace(EMAIL, "[email]");
}

export function truncateChars(value: string, max: number): string {
  const chars = Array.from(value);
  if (chars.length <= max) return value;
  return chars.slice(0, max).join("");
}

export function withoutEmail(value: string | null): string | null {
  if (!value || value.includes("@")) return null;
  return value;
}

function fnv(value: string, seed: number): string {
  let hash = seed >>> 0;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

export function shortHash(value: string): string {
  return `${fnv(value, 0x811c9dc5)}${fnv(value, 0x9e3779b1)}`;
}
