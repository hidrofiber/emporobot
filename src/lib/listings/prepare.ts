import { extensionForType } from "./files";
import { readExifOrientation, readStoredImageSize, stripImageMetadata } from "./exif";
import { orientationTransform, shouldCopyOrientedBitmap } from "./orient";

type ImageType = "image/jpeg" | "image/png" | "image/webp";

/**
 * 8×4-JPEG, EXIF-Orientation 6. Ein Browser, der
 * `createImageBitmap(..., { imageOrientation: "from-image" })` wirklich
 * anwendet, liefert daraus 4×8. Die Datei ist absichtlich klein und gültig,
 * damit die Probe in Chrome, Firefox und Safari dekodiert.
 */
const ORIENTATION_PROBE_JPEG = Uint8Array.from(atob(
  "/9j/4QAiRXhpZgAASUkqAAgAAAABABIBAwABAAAABgAAAAAAAAD/4AAQSkZJRgABAgAAAQABAAD//gAQTGF2YzYwLjMxLjEwMgD/2wBDAAgGBgcGBwgICAgICAkJCQoKCgkJCQkKCgoKCgoMDAwKCgoKCgoKDAwMDA0ODQ0NDA0ODg8PDxISEREVFRUZGR//xABLAAEBAAAAAAAAAAAAAAAAAAAACAEBAAAAAAAAAAAAAAAAAAAAABABAAAAAAAAAAAAAAAAAAAAABEBAAAAAAAAAAAAAAAAAAAAAP/AABEIAAQACAMBIgACEQADEQD/2gAMAwEAAhEDEQA/AJ/AB//Z",
), (char) => char.charCodeAt(0));

let orientationProbe: Promise<boolean> | null = null;

/** Strippt Metadaten und zeichnet das Bild neu, bevor ein Byte hochgeladen wird. */
export async function prepareImageBytes(bytes: Uint8Array, imageType: ImageType): Promise<Uint8Array> {
  try {
    const baked = await bakeImageOrientation(bytes, imageType);
    if (baked) return stripImageMetadata(baked);
  } catch {
    // Dekodieren kann scheitern. Die Metadaten fallen unten trotzdem weg.
  }
  return stripImageMetadata(bytes);
}

/**
 * Dreht die sichtbaren Pixel um 90° im Uhrzeigersinn.
 * Breite und Höhe tauschen, ohne das Bild zu strecken. Das Ergebnis hat kein EXIF:
 * ein weiterer Durchlauf dreht nur die bereits aufrechten Pixel, nicht noch einmal
 * eine alte Orientation.
 */
export async function rotateClockwiseBytes(bytes: Uint8Array, imageType: ImageType): Promise<Uint8Array | null> {
  if (typeof document === "undefined") return null;
  const decoded = await decodeDisplayed(bytes, imageType);
  if (!decoded) return null;
  try {
    const painted = await paint(
      decoded.source,
      decoded.width,
      decoded.height,
      imageType,
      orientationTransform(6, decoded.width, decoded.height),
    );
    return painted ? stripImageMetadata(painted) : null;
  } finally {
    decoded.close();
  }
}

export function storageObjectPath(userId: string, listingId: string, imageType: ImageType, id = crypto.randomUUID()) {
  return `${userId}/${listingId}/${id}.${extensionForType(imageType)}`;
}

export function exifOrientationProbeJpeg(): Uint8Array {
  return ORIENTATION_PROBE_JPEG;
}

/**
 * EXIF-Orientation in die Pixel backen, ohne sie in Chrome, Safari oder Firefox
 * ein zweites Mal zu drehen.
 *
 * 1. Tag 1–8 und die gespeicherte JPEG-/PNG-Größe werden gelesen, bevor etwas
 *    entfernt wird.
 * 2. Primär `createImageBitmap(blob, { imageOrientation: "from-image" })`.
 *    Die Probe oben sagt, ob der Browser die Option anwendet. Chrome, Firefox
 *    und aktuelles Safari bestehen sie: das Bitmap ist schon aufrecht, der
 *    Canvas kopiert 1:1 und transformiert nicht noch einmal.
 *    Chrome 157 wendet Orientation auch bei `imageOrientation: "none"` an.
 *    "none" ist deshalb kein Rohpixel-Pfad und wird nicht benutzt.
 * 3. Orientation 5–8 tauscht die Maße. Ist das Bitmap schon getauscht, wird
 *    nur kopiert. Stimmt es noch mit SOF/IHDR überein, hat der Decoder die
 *    Option für diese Datei ignoriert: die Bytes werden erst gestrippt — ohne
 *    Tag kann kein Browser mehr automatisch drehen — und die Matrix läuft
 *    genau einmal. Schlägt die Probe fehl, gibt es keinen from-image-Pfad,
 *    sondern direkt diesen Strip.
 * 4. Orientation 2, 3 und 4 ändern die Maße nicht. Dafür gilt die Probe.
 *    So wird 3 um 180° und 6/8 um 90° aufgerichtet, ohne 6/8 doppelt zu drehen.
 * 5. Fehlt `createImageBitmap` oder wirft der Options-Parameter (ältere
 *    Safari-Builds), dekodiert der `<img>`-Fallback die gestrippte Datei.
 *    `image-orientation: from-image` findet kein Tag, `drawImage` liefert die
 *    Sensorpixel, dieselbe Matrix richtet sie einmal aus.
 * 6. `toBlob` schreibt die Pixel neu. `stripImageMetadata` entfernt danach
 *    Standort, Kamera und übrig gebliebenes EXIF.
 */
async function bakeImageOrientation(bytes: Uint8Array, imageType: ImageType): Promise<Uint8Array | null> {
  if (typeof document === "undefined") return null;
  const orientation = readExifOrientation(bytes);
  const stored = readStoredImageSize(bytes);
  if (typeof createImageBitmap === "function") {
    const honors = await browserBakesExifOrientation();
    if (honors) {
      try {
        const bitmap = await createImageBitmap(blobFrom(bytes, imageType), { imageOrientation: "from-image" });
        try {
          if (
            shouldCopyOrientedBitmap({
              orientation,
              honorsFromImage: true,
              stored,
              decodedWidth: bitmap.width,
              decodedHeight: bitmap.height,
            })
          ) {
            return await paint(bitmap, bitmap.width, bitmap.height, imageType, orientationTransform(1, bitmap.width, bitmap.height));
          }
        } finally {
          bitmap.close();
        }
      } catch {
        // Options-Parameter oder diese eine Datei: weiter mit dem Strip-Pfad.
      }
    }
    try {
      const stripped = stripImageMetadata(bytes);
      const bitmap = await createImageBitmap(blobFrom(stripped, imageType));
      try {
        return await paint(bitmap, bitmap.width, bitmap.height, imageType, orientationTransform(orientation, bitmap.width, bitmap.height));
      } finally {
        bitmap.close();
      }
    } catch {
      // Ältere WebKit-Builds ohne nutzbares createImageBitmap.
    }
  }
  const stripped = stripImageMetadata(bytes);
  const url = URL.createObjectURL(blobFrom(stripped, imageType));
  try {
    const image = await loadImage(url);
    const width = image.naturalWidth || image.width;
    const height = image.naturalHeight || image.height;
    return await paint(image, width, height, imageType, orientationTransform(orientation, width, height));
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function decodeDisplayed(
  bytes: Uint8Array,
  imageType: ImageType,
): Promise<{ source: CanvasImageSource; width: number; height: number; close: () => void } | null> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(blobFrom(bytes, imageType), { imageOrientation: "from-image" });
      return { source: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close() };
    } catch {
      try {
        const bitmap = await createImageBitmap(blobFrom(bytes, imageType));
        return { source: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close() };
      } catch {
        // img-Fallback unten.
      }
    }
  }
  const url = URL.createObjectURL(blobFrom(bytes, imageType));
  try {
    const image = await loadImage(url);
    return {
      source: image,
      width: image.naturalWidth || image.width,
      height: image.naturalHeight || image.height,
      close: () => URL.revokeObjectURL(url),
    };
  } catch {
    URL.revokeObjectURL(url);
    return null;
  }
}

function browserBakesExifOrientation(): Promise<boolean> {
  if (!orientationProbe) {
    orientationProbe = (async () => {
      try {
        const bitmap = await createImageBitmap(blobFrom(ORIENTATION_PROBE_JPEG, "image/jpeg"), {
          imageOrientation: "from-image",
        });
        try {
          return bitmap.width === 4 && bitmap.height === 8;
        } finally {
          bitmap.close();
        }
      } catch {
        return false;
      }
    })();
  }
  return orientationProbe;
}

async function paint(
  source: CanvasImageSource,
  width: number,
  height: number,
  imageType: ImageType,
  plan: ReturnType<typeof orientationTransform>,
): Promise<Uint8Array | null> {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, plan.canvasWidth);
  canvas.height = Math.max(1, plan.canvasHeight);
  const context = canvas.getContext("2d");
  if (!context) return null;
  context.setTransform(...plan.matrix);
  context.drawImage(source, 0, 0, Math.max(1, width), Math.max(1, height));
  const encoded = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob((next) => resolve(next), imageType, 0.92);
  });
  if (!encoded) return null;
  return new Uint8Array(await encoded.arrayBuffer());
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("image_decode_failed"));
    image.src = url;
  });
}

function blobFrom(bytes: Uint8Array, type: string): Blob {
  const copy = bytes.slice();
  return new Blob([copy.buffer], { type });
}
