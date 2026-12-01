import { sniffImageType } from "./exif";

export const MAX_LISTING_IMAGES = 10;
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp"]);

export type ImageReject = "size" | "type" | "count";

export function extensionForType(type: "image/jpeg" | "image/png" | "image/webp") {
  if (type === "image/jpeg") return "jpg";
  if (type === "image/png") return "png";
  return "webp";
}

export function classifyImageFile(input: {
  name: string;
  type: string;
  size: number;
  bytes?: Uint8Array;
  remainingSlots: number;
}): { ok: true; type: "image/jpeg" | "image/png" | "image/webp" } | { ok: false; reason: ImageReject } {
  if (input.remainingSlots < 1) return { ok: false, reason: "count" };
  if (input.size > MAX_IMAGE_BYTES) return { ok: false, reason: "size" };
  const declared = input.type.toLowerCase();
  if (!ALLOWED.has(declared)) return { ok: false, reason: "type" };
  if (input.bytes) {
    const sniffed = sniffImageType(input.bytes);
    if (sniffed !== declared) return { ok: false, reason: "type" };
  }
  return { ok: true, type: declared as "image/jpeg" | "image/png" | "image/webp" };
}
