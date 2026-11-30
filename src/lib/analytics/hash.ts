export async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  const bytes = new Uint8Array(digest);
  let hex = "";
  for (const byte of bytes) hex += byte.toString(16).padStart(2, "0");
  return hex;
}

/** visitor_hash = sha256(salt + "|" + ip + "|" + userAgent). Die IP bleibt nur in diesem String. */
export function visitorHash(salt: string, ip: string, userAgent: string): Promise<string> {
  return sha256Hex(`${salt}|${ip}|${userAgent}`);
}
