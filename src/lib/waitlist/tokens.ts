import { sha256Hex } from "../analytics/hash";

/** 32 Byte, URL-sicher, ohne Padding. Der Klartext steht nur im Link. */
export function createToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/g, "");
}

export function tokenHash(token: string): Promise<string> {
  return sha256Hex(token);
}
