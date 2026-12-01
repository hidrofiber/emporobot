import { orientationSwapsAxes, type ExifOrientation } from "./exif";

export type OrientationPlan = {
  canvasWidth: number;
  canvasHeight: number;
  /** CanvasRenderingContext2D.setTransform(a, b, c, d, e, f). */
  matrix: [number, number, number, number, number, number];
};

/**
 * Abbildung der rohen Pixelmaße auf den Canvas.
 * Orientation 6 ist 90° im Uhrzeigersinn: (x, y) → (height − y, x).
 * Orientation 8 ist 90° gegen den Uhrzeigersinn, 3 ist 180°.
 * Der Canvas setzt genau diese Matrix, nachdem width/height gesetzt wurden
 * (das Setzen der Maße löscht die Transformation).
 */
export function orientationTransform(orientation: ExifOrientation, width: number, height: number): OrientationPlan {
  const swap = orientationSwapsAxes(orientation);
  const matrix: Record<ExifOrientation, OrientationPlan["matrix"]> = {
    1: [1, 0, 0, 1, 0, 0],
    2: [-1, 0, 0, 1, width, 0],
    3: [-1, 0, 0, -1, width, height],
    4: [1, 0, 0, -1, 0, height],
    5: [0, 1, 1, 0, 0, 0],
    6: [0, 1, -1, 0, height, 0],
    7: [0, -1, -1, 0, height, width],
    8: [0, -1, 1, 0, 0, width],
  };
  return {
    canvasWidth: swap ? height : width,
    canvasHeight: swap ? width : height,
    matrix: matrix[orientation],
  };
}

/** Zielpixel eines Quellpixels. Pixelmitten vermeiden die Kante der affinen Abbildung. */
export function orientedPixel(
  orientation: ExifOrientation,
  x: number,
  y: number,
  width: number,
  height: number,
): { x: number; y: number } {
  const plan = orientationTransform(orientation, width, height);
  const [a, b, c, d, e, f] = plan.matrix;
  const dx = a * (x + 0.5) + c * (y + 0.5) + e;
  const dy = b * (x + 0.5) + d * (y + 0.5) + f;
  return { x: Math.floor(dx), y: Math.floor(dy) };
}

/**
 * Ob das bereits dekodierte Bitmap 1:1 kopiert werden darf.
 * Getauschte Maße bei Orientation 5–8 bedeuten: der Decoder hat die
 * Ausrichtung schon eingebacken, eine weitere Matrix würde doppelt drehen.
 * Rohmaße bedeuten: noch nicht eingebacken, die Matrix kommt genau einmal
 * auf die gestrippten Bytes. Orientation 2/3/4 ändert die Maße nicht,
 * dafür gilt die Probe `honorsFromImage`.
 */
export function shouldCopyOrientedBitmap(input: {
  orientation: ExifOrientation;
  honorsFromImage: boolean;
  stored: { width: number; height: number } | null;
  decodedWidth: number;
  decodedHeight: number;
}): boolean {
  if (input.orientation === 1) return true;
  const stored = input.stored;
  if (orientationSwapsAxes(input.orientation) && stored && stored.width !== stored.height) {
    const swapped = input.decodedWidth === stored.height && input.decodedHeight === stored.width;
    const raw = input.decodedWidth === stored.width && input.decodedHeight === stored.height;
    if (swapped) return true;
    if (raw) return false;
  }
  return input.honorsFromImage;
}
