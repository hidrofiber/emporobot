import { expect, test } from "vitest";
import { imageHasMarker, sniffImageType, stripImageMetadata } from "./exif";
import { classifyImageFile, MAX_IMAGE_BYTES } from "./files";

test("jpeg, png and webp lose camera metadata and keep the image body", () => {
  const jpeg = concat(
    bytes(0xff, 0xd8),
    app1("GPSLatitudeExif"),
    bytes(0xff, 0xda, 0x00, 0x02),
    text("KEEPPIXEL"),
    bytes(0xff, 0xd9),
  );
  const png = concat(pngSignature(), pngChunk("IHDR", text("header")), pngChunk("eXIf", text("GPSLatitude")), pngChunk("IEND", new Uint8Array()));
  const webp = webpFile(text("GPSLatitude"), text("PIXELS"));

  for (const sample of [jpeg, png, webp]) {
    expect(imageHasMarker(sample, "GPSLatitude")).toBe(true);
    const stripped = stripImageMetadata(sample);
    expect(imageHasMarker(stripped, "GPSLatitude")).toBe(false);
    expect(sniffImageType(stripped)).toBe(sniffImageType(sample));
  }
  expect(imageHasMarker(stripImageMetadata(jpeg), "KEEPPIXEL")).toBe(true);
  expect(imageHasMarker(stripImageMetadata(png), "header")).toBe(true);
  expect(imageHasMarker(stripImageMetadata(webp), "PIXELS")).toBe(true);
  expect(() => stripImageMetadata(text("nope"))).toThrow(/unsupported_image/);
});

test("files over 8 MB, the wrong type or the 11th image are refused by name", () => {
  const jpeg = bytes(0xff, 0xd8, 0xff, 0xd9);
  expect(classifyImageFile({ name: "a.jpg", type: "image/jpeg", size: 10, bytes: jpeg, remainingSlots: 1 }).ok).toBe(true);
  expect(classifyImageFile({ name: "a.jpg", type: "image/jpeg", size: MAX_IMAGE_BYTES + 1, remainingSlots: 1 })).toEqual({
    ok: false,
    reason: "size",
  });
  expect(classifyImageFile({ name: "a.gif", type: "image/gif", size: 10, remainingSlots: 1 })).toEqual({
    ok: false,
    reason: "type",
  });
  expect(classifyImageFile({ name: "a.jpg", type: "image/jpeg", size: 10, bytes: text("not-a-jpeg"), remainingSlots: 1 })).toEqual({
    ok: false,
    reason: "type",
  });
  expect(classifyImageFile({ name: "a.jpg", type: "image/jpeg", size: 10, remainingSlots: 0 })).toEqual({
    ok: false,
    reason: "count",
  });
});

function app1(payload: string) {
  const data = text(payload);
  const length = data.length + 2;
  return concat(bytes(0xff, 0xe1, (length >> 8) & 0xff, length & 0xff), data);
}

function pngSignature() {
  return bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
}

function pngChunk(type: string, data: Uint8Array) {
  const length = new Uint8Array(4);
  length[0] = (data.length >>> 24) & 0xff;
  length[1] = (data.length >>> 16) & 0xff;
  length[2] = (data.length >>> 8) & 0xff;
  length[3] = data.length & 0xff;
  return concat(length, text(type), data, bytes(0, 0, 0, 0));
}

function webpFile(exif: Uint8Array, pixels: Uint8Array) {
  const exifChunk = riffChunk("EXIF", exif);
  const pixelChunk = riffChunk("VP8 ", pixels);
  const payload = concat(text("WEBP"), exifChunk, pixelChunk);
  const size = new Uint8Array(4);
  size[0] = payload.length & 0xff;
  size[1] = (payload.length >> 8) & 0xff;
  size[2] = (payload.length >> 16) & 0xff;
  size[3] = (payload.length >> 24) & 0xff;
  return concat(text("RIFF"), size, payload);
}

function riffChunk(type: string, data: Uint8Array) {
  const size = new Uint8Array(4);
  size[0] = data.length & 0xff;
  size[1] = (data.length >> 8) & 0xff;
  size[2] = (data.length >> 16) & 0xff;
  size[3] = (data.length >> 24) & 0xff;
  const pad = data.length % 2 === 1 ? bytes(0) : new Uint8Array();
  return concat(text(type), size, data, pad);
}

function text(value: string) {
  return Uint8Array.from(value, (char) => char.charCodeAt(0));
}

function bytes(...values: number[]) {
  return Uint8Array.from(values);
}

function concat(...parts: Uint8Array[]) {
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}
