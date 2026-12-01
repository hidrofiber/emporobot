import { expect, test } from "vitest";
import { imageHasMarker, readExifOrientation, readStoredImageSize, sniffImageType, stripImageMetadata } from "./exif";
import { classifyImageFile, MAX_IMAGE_BYTES } from "./files";
import { exifOrientationProbeJpeg } from "./prepare";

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

test("jpeg EXIF orientation 1, 3, 6 and 8 is read before the tag is stripped", () => {
  for (const orientation of [1, 3, 6, 8] as const) {
    const jpeg = orientedJpeg(orientation, "II");
    expect(readExifOrientation(jpeg), String(orientation)).toBe(orientation);
    expect(readStoredImageSize(jpeg)).toEqual({ width: 8, height: 4 });
    expect(readExifOrientation(stripImageMetadata(jpeg))).toBe(1);
    expect(imageHasMarker(stripImageMetadata(jpeg), "KEEPPIXEL")).toBe(true);
  }
  expect(readExifOrientation(orientedJpeg(8, "MM"))).toBe(8);
  expect(readExifOrientation(orientedJpeg(9, "II"))).toBe(1);
  const probe = exifOrientationProbeJpeg();
  expect(readExifOrientation(probe)).toBe(6);
  expect(readStoredImageSize(probe)).toEqual({ width: 8, height: 4 });
  expect(readExifOrientation(stripImageMetadata(probe))).toBe(1);
});

test("png and webp expose the same TIFF orientation tag", () => {
  const tiff = tiffOrientation(6, "II");
  const png = concat(
    pngSignature(),
    pngChunk("IHDR", bytes(0, 0, 0, 8, 0, 0, 0, 4, 8, 2, 0, 0, 0)),
    pngChunk("eXIf", tiff),
    pngChunk("IEND", new Uint8Array()),
  );
  const webp = webpFile(tiff, text("PIXELS"));
  expect(readExifOrientation(png)).toBe(6);
  expect(readStoredImageSize(png)).toEqual({ width: 8, height: 4 });
  expect(readExifOrientation(stripImageMetadata(png))).toBe(1);
  expect(readExifOrientation(webp)).toBe(6);
  expect(readExifOrientation(stripImageMetadata(webp))).toBe(1);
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

function orientedJpeg(orientation: number, endian: "II" | "MM") {
  return concat(
    bytes(0xff, 0xd8),
    app1Exif(orientation, endian),
    bytes(0xff, 0xc0, 0x00, 0x0b, 0x08, 0x00, 0x04, 0x00, 0x08, 0x01, 0x01, 0x11, 0x00),
    bytes(0xff, 0xda, 0x00, 0x02),
    text("KEEPPIXEL"),
    bytes(0xff, 0xd9),
  );
}

function app1Exif(orientation: number, endian: "II" | "MM") {
  const payload = concat(text("Exif\0\0"), tiffOrientation(orientation, endian));
  const length = payload.length + 2;
  return concat(bytes(0xff, 0xe1, (length >> 8) & 0xff, length & 0xff), payload);
}

function tiffOrientation(orientation: number, endian: "II" | "MM") {
  const little = endian === "II";
  const u16 = (value: number) => (little ? bytes(value & 0xff, (value >> 8) & 0xff) : bytes((value >> 8) & 0xff, value & 0xff));
  const u32 = (value: number) =>
    little
      ? bytes(value & 0xff, (value >> 8) & 0xff, (value >> 16) & 0xff, (value >> 24) & 0xff)
      : bytes((value >> 24) & 0xff, (value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff);
  return concat(text(endian), u16(0x2a), u32(8), u16(1), u16(0x0112), u16(3), u32(1), u16(orientation), bytes(0, 0), u32(0));
}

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
