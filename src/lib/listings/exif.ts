const JPEG_SOI = [0xff, 0xd8];
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

const PNG_DROP = new Set(["eXIf", "tEXt", "zTXt", "iTXt", "tIME"]);

export type ExifOrientation = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export function sniffImageType(bytes: Uint8Array): "image/jpeg" | "image/png" | "image/webp" | null {
  if (isJpeg(bytes)) return "image/jpeg";
  if (isPng(bytes)) return "image/png";
  if (isWebp(bytes)) return "image/webp";
  return null;
}

/**
 * Liest das TIFF-Tag 0x0112 aus JPEG-APP1, PNG-eXIf oder WebP-EXIF.
 * Fehlt es oder ist es außerhalb 1–8, gilt die Datei als ungedreht (1).
 */
export function readExifOrientation(bytes: Uint8Array): ExifOrientation {
  const tiff = exifTiff(bytes);
  const value = tiff ? readTiffOrientation(tiff) : null;
  if (value === 1 || value === 2 || value === 3 || value === 4 || value === 5 || value === 6 || value === 7 || value === 8) {
    return value;
  }
  return 1;
}

/** Gespeicherte Pixelmaße vor jeder Orientation-Korrektur. JPEG aus SOF, PNG aus IHDR. */
export function readStoredImageSize(bytes: Uint8Array): { width: number; height: number } | null {
  if (isJpeg(bytes)) return jpegStoredSize(bytes);
  if (isPng(bytes)) return pngStoredSize(bytes);
  return null;
}

/** Orientation 5–8 spiegelt auf die Diagonale und tauscht Breite und Höhe. */
export function orientationSwapsAxes(orientation: ExifOrientation): boolean {
  return orientation >= 5;
}

/** Entfernt EXIF, XMP, IPTC und Text-Metadaten. Unbekannte Bytes werden nicht zurückgegeben. */
export function stripImageMetadata(bytes: Uint8Array): Uint8Array {
  if (isJpeg(bytes)) return stripJpeg(bytes);
  if (isPng(bytes)) return stripPng(bytes);
  if (isWebp(bytes)) return stripWebp(bytes);
  throw new Error("unsupported_image");
}

export function imageHasMarker(bytes: Uint8Array, marker: string): boolean {
  return bytesIncludes(bytes, marker);
}

function isJpeg(bytes: Uint8Array) {
  return bytes.length > 3 && bytes[0] === JPEG_SOI[0] && bytes[1] === JPEG_SOI[1];
}

function isPng(bytes: Uint8Array) {
  if (bytes.length < PNG_SIGNATURE.length) return false;
  return PNG_SIGNATURE.every((value, index) => bytes[index] === value);
}

function isWebp(bytes: Uint8Array) {
  return (
    bytes.length > 16 &&
    ascii(bytes, 0, 4) === "RIFF" &&
    ascii(bytes, 8, 12) === "WEBP"
  );
}

function exifTiff(bytes: Uint8Array): Uint8Array | null {
  if (isJpeg(bytes)) return jpegExifTiff(bytes);
  if (isPng(bytes)) return pngExifTiff(bytes);
  if (isWebp(bytes)) return webpExifTiff(bytes);
  return null;
}

function jpegExifTiff(bytes: Uint8Array): Uint8Array | null {
  let index = 2;
  while (index + 3 < bytes.length) {
    if (bytes[index] !== 0xff) break;
    while (index < bytes.length && bytes[index] === 0xff) index += 1;
    if (index >= bytes.length) break;
    const marker = bytes[index]!;
    index += 1;
    if (marker === 0xda || marker === 0xd9) break;
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    if (index + 1 >= bytes.length) break;
    const length = (bytes[index]! << 8) | bytes[index + 1]!;
    if (length < 2 || index + length > bytes.length) break;
    if (marker === 0xe1 && length > 8 && ascii(bytes, index + 2, index + 6) === "Exif") {
      return bytes.subarray(index + 8, index + length);
    }
    index += length;
  }
  return null;
}

function pngExifTiff(bytes: Uint8Array): Uint8Array | null {
  let index = PNG_SIGNATURE.length;
  while (index + 12 <= bytes.length) {
    const length = readUint32(bytes, index);
    const type = ascii(bytes, index + 4, index + 8);
    const dataStart = index + 8;
    const chunkEnd = index + 12 + length;
    if (length < 0 || chunkEnd > bytes.length) break;
    if (type === "eXIf") return bytes.subarray(dataStart, dataStart + length);
    index = chunkEnd;
    if (type === "IEND") break;
  }
  return null;
}

function webpExifTiff(bytes: Uint8Array): Uint8Array | null {
  let index = 12;
  while (index + 8 <= bytes.length) {
    const type = ascii(bytes, index, index + 4);
    const size = readUint32LE(bytes, index + 4);
    const dataStart = index + 8;
    const dataEnd = dataStart + size;
    const padded = dataEnd + (size % 2);
    if (size < 0 || padded > bytes.length) break;
    if (type === "EXIF") {
      const payload = bytes.subarray(dataStart, dataEnd);
      if (payload.length > 6 && ascii(payload, 0, 4) === "Exif") return payload.subarray(6);
      return payload;
    }
    index = padded;
  }
  return null;
}

function readTiffOrientation(tiff: Uint8Array): number | null {
  if (tiff.length < 8) return null;
  const little = tiff[0] === 0x49 && tiff[1] === 0x49;
  const big = tiff[0] === 0x4d && tiff[1] === 0x4d;
  if (!little && !big) return null;
  const u16 = (offset: number) => {
    if (offset + 1 >= tiff.length) return null;
    const first = tiff[offset] ?? 0;
    const second = tiff[offset + 1] ?? 0;
    return little ? first | (second << 8) : (first << 8) | second;
  };
  const u32 = (offset: number) => {
    if (offset + 3 >= tiff.length) return null;
    const bytes = [tiff[offset] ?? 0, tiff[offset + 1] ?? 0, tiff[offset + 2] ?? 0, tiff[offset + 3] ?? 0];
    if (little) return (bytes[0]! | (bytes[1]! << 8) | (bytes[2]! << 16) | (bytes[3]! << 24)) >>> 0;
    return ((bytes[0]! << 24) | (bytes[1]! << 16) | (bytes[2]! << 8) | bytes[3]!) >>> 0;
  };
  if (u16(2) !== 0x002a) return null;
  const offset = u32(4);
  if (offset == null || offset + 2 > tiff.length) return null;
  const count = u16(offset);
  if (count == null || count > 256) return null;
  for (let entry = 0; entry < count; entry += 1) {
    const cursor = offset + 2 + entry * 12;
    if (cursor + 12 > tiff.length) break;
    if (u16(cursor) !== 0x0112) continue;
    const type = u16(cursor + 2);
    const values = u32(cursor + 4);
    if (values !== 1) continue;
    if (type === 3) return u16(cursor + 8);
    if (type === 4) return u32(cursor + 8);
  }
  return null;
}

function jpegStoredSize(bytes: Uint8Array): { width: number; height: number } | null {
  let index = 2;
  while (index + 7 < bytes.length) {
    if (bytes[index] !== 0xff) break;
    while (index < bytes.length && bytes[index] === 0xff) index += 1;
    if (index >= bytes.length) break;
    const marker = bytes[index]!;
    index += 1;
    if (marker === 0xda || marker === 0xd9) break;
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    if (index + 1 >= bytes.length) break;
    const length = (bytes[index]! << 8) | bytes[index + 1]!;
    if (length < 2 || index + length > bytes.length) break;
    const frame = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
    if (frame && length >= 7) {
      const height = (bytes[index + 3]! << 8) | bytes[index + 4]!;
      const width = (bytes[index + 5]! << 8) | bytes[index + 6]!;
      if (width > 0 && height > 0) return { width, height };
    }
    index += length;
  }
  return null;
}

function pngStoredSize(bytes: Uint8Array): { width: number; height: number } | null {
  let index = PNG_SIGNATURE.length;
  while (index + 24 <= bytes.length) {
    const length = readUint32(bytes, index);
    const type = ascii(bytes, index + 4, index + 8);
    const chunkEnd = index + 12 + length;
    if (length < 0 || chunkEnd > bytes.length) break;
    if (type === "IHDR" && length >= 8) {
      const width = readUint32(bytes, index + 8);
      const height = readUint32(bytes, index + 12);
      if (width > 0 && height > 0) return { width, height };
    }
    index = chunkEnd;
    if (type === "IEND") break;
  }
  return null;
}

function stripJpeg(bytes: Uint8Array): Uint8Array {
  const out: number[] = [0xff, 0xd8];
  let index = 2;
  while (index + 1 < bytes.length) {
    if (bytes[index] !== 0xff) break;
    while (index < bytes.length && bytes[index] === 0xff) index += 1;
    if (index >= bytes.length) break;
    const marker = bytes[index]!;
    index += 1;
    if (marker === 0xd9) {
      out.push(0xff, 0xd9);
      break;
    }
    if (marker === 0xda) {
      out.push(0xff, 0xda);
      for (let rest = index; rest < bytes.length; rest += 1) out.push(bytes[rest]!);
      break;
    }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      out.push(0xff, marker);
      continue;
    }
    if (index + 1 >= bytes.length) break;
    const length = (bytes[index]! << 8) | bytes[index + 1]!;
    if (length < 2 || index + length > bytes.length) break;
    const drop = marker === 0xe1 || marker === 0xed;
    if (!drop) {
      out.push(0xff, marker);
      for (let cursor = index; cursor < index + length; cursor += 1) out.push(bytes[cursor]!);
    }
    index += length;
  }
  return Uint8Array.from(out);
}

function stripPng(bytes: Uint8Array): Uint8Array {
  const out: number[] = [...PNG_SIGNATURE];
  let index = PNG_SIGNATURE.length;
  while (index + 12 <= bytes.length) {
    const length = readUint32(bytes, index);
    const type = ascii(bytes, index + 4, index + 8);
    const chunkEnd = index + 12 + length;
    if (length < 0 || chunkEnd > bytes.length) break;
    if (!PNG_DROP.has(type)) {
      for (let cursor = index; cursor < chunkEnd; cursor += 1) out.push(bytes[cursor]!);
    }
    index = chunkEnd;
    if (type === "IEND") break;
  }
  return Uint8Array.from(out);
}

function stripWebp(bytes: Uint8Array): Uint8Array {
  const chunks: Uint8Array[] = [];
  let index = 12;
  while (index + 8 <= bytes.length) {
    const type = ascii(bytes, index, index + 4);
    const size = readUint32LE(bytes, index + 4);
    const dataStart = index + 8;
    const dataEnd = dataStart + size;
    const padded = dataEnd + (size % 2);
    if (size < 0 || padded > bytes.length) break;
    if (type === "EXIF" || type === "XMP ") {
      index = padded;
      continue;
    }
    const chunk = bytes.slice(index, padded);
    if (type === "VP8X" && chunk.length >= 9) {
      const copy = chunk.slice();
      copy[8] = copy[8]! & ~0x0c;
      chunks.push(copy);
    } else {
      chunks.push(chunk);
    }
    index = padded;
  }
  let payload = 4;
  for (const chunk of chunks) payload += chunk.length;
  const out = new Uint8Array(8 + payload);
  out.set(bytes.subarray(0, 4), 0);
  writeUint32LE(out, 4, payload);
  out.set(bytes.subarray(8, 12), 8);
  let cursor = 12;
  for (const chunk of chunks) {
    out.set(chunk, cursor);
    cursor += chunk.length;
  }
  return out;
}

function ascii(bytes: Uint8Array, start: number, end: number) {
  let text = "";
  for (let index = start; index < end; index += 1) text += String.fromCharCode(bytes[index] ?? 0);
  return text;
}

function readUint32(bytes: Uint8Array, offset: number) {
  return (
    ((bytes[offset] ?? 0) << 24) |
    ((bytes[offset + 1] ?? 0) << 16) |
    ((bytes[offset + 2] ?? 0) << 8) |
    (bytes[offset + 3] ?? 0)
  ) >>> 0;
}

function readUint32LE(bytes: Uint8Array, offset: number) {
  return (
    (bytes[offset] ?? 0) |
    ((bytes[offset + 1] ?? 0) << 8) |
    ((bytes[offset + 2] ?? 0) << 16) |
    ((bytes[offset + 3] ?? 0) << 24)
  ) >>> 0;
}

function writeUint32LE(bytes: Uint8Array, offset: number, value: number) {
  bytes[offset] = value & 0xff;
  bytes[offset + 1] = (value >> 8) & 0xff;
  bytes[offset + 2] = (value >> 16) & 0xff;
  bytes[offset + 3] = (value >> 24) & 0xff;
}

function bytesIncludes(bytes: Uint8Array, marker: string) {
  const needle = Array.from(marker).map((char) => char.charCodeAt(0));
  if (needle.length === 0 || needle.length > bytes.length) return false;
  for (let index = 0; index <= bytes.length - needle.length; index += 1) {
    let found = true;
    for (let step = 0; step < needle.length; step += 1) {
      if (bytes[index + step] !== needle[step]) {
        found = false;
        break;
      }
    }
    if (found) return true;
  }
  return false;
}
