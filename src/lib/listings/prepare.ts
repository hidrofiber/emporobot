import { extensionForType } from "./files";
import { stripImageMetadata } from "./exif";

type ImageType = "image/jpeg" | "image/png" | "image/webp";

/** Strippt Metadaten und zeichnet das Bild neu, bevor ein Byte hochgeladen wird. */
export async function prepareImageBytes(bytes: Uint8Array, imageType: ImageType): Promise<Uint8Array> {
  const stripped = stripImageMetadata(bytes);
  const redrawn = await redraw(stripped, imageType);
  if (!redrawn) return stripped;
  return stripImageMetadata(redrawn);
}

export function storageObjectPath(userId: string, listingId: string, imageType: ImageType, id = crypto.randomUUID()) {
  return `${userId}/${listingId}/${id}.${extensionForType(imageType)}`;
}

async function redraw(bytes: Uint8Array, imageType: ImageType): Promise<Uint8Array | null> {
  if (typeof document === "undefined" || typeof createImageBitmap !== "function") return null;
  try {
    const blob = new Blob([bytes.slice().buffer], { type: imageType });
    const bitmap = await createImageBitmap(blob);
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width || 1;
    canvas.height = bitmap.height || 1;
    const context = canvas.getContext("2d");
    if (!context) return null;
    context.drawImage(bitmap, 0, 0);
    bitmap.close();
    const encoded = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((next) => resolve(next), imageType, 0.92);
    });
    if (!encoded) return null;
    return new Uint8Array(await encoded.arrayBuffer());
  } catch {
    return null;
  }
}
