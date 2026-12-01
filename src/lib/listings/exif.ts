const JPEG_SOI = [0xff, 0xd8];
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

const PNG_DROP = new Set(["eXIf", "tEXt", "zTXt", "iTXt", "tIME"]);

export function sniffImageType(bytes: Uint8Array): "image/jpeg" | "image/png" | "image/webp" | null {
  if (isJpeg(bytes)) return "image/jpeg";
  if (isPng(bytes)) return "image/png";
  if (isWebp(bytes)) return "image/webp";
  return null;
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
