import { expect, test } from "vitest";
import type { ExifOrientation } from "./exif";
import { orientedPixel, orientationTransform, shouldCopyOrientedBitmap } from "./orient";

test("a 90 degree canvas turn swaps the sides and four turns restore the raster", () => {
  const source = [1, 2, 3, 4, 5, 6];
  const once = raster(source, 3, 2, 6);
  expect(once).toEqual({ width: 2, height: 3, values: [4, 1, 5, 2, 6, 3] });
  expect(orientationTransform(6, 4032, 3024)).toMatchObject({ canvasWidth: 3024, canvasHeight: 4032 });
  expect(orientationTransform(8, 4032, 3024)).toMatchObject({ canvasWidth: 3024, canvasHeight: 4032 });
  expect(orientationTransform(3, 4032, 3024)).toMatchObject({ canvasWidth: 4032, canvasHeight: 3024 });
  expect(orientationTransform(1, 4032, 3024)).toMatchObject({ canvasWidth: 4032, canvasHeight: 3024 });

  let values = source;
  let width = 3;
  let height = 2;
  for (let turn = 0; turn < 4; turn += 1) {
    const next = raster(values, width, height, 6);
    values = next.values;
    width = next.width;
    height = next.height;
  }
  expect(width).toBe(3);
  expect(height).toBe(2);
  expect(values).toEqual(source);
});

test("orientation 1, 3, 6 and 8 map pixels without leaving the destination", () => {
  expect(raster([1, 2, 3, 4], 2, 2, 1).values).toEqual([1, 2, 3, 4]);
  expect(raster([1, 2, 3, 4], 2, 2, 3).values).toEqual([4, 3, 2, 1]);
  expect(raster([1, 2, 3, 4, 5, 6], 3, 2, 6).values).toEqual([4, 1, 5, 2, 6, 3]);
  expect(raster([1, 2, 3, 4, 5, 6], 3, 2, 8)).toEqual({ width: 2, height: 3, values: [3, 6, 2, 5, 1, 4] });
});

test("an already swapped bitmap is copied and a raw bitmap is transformed once", () => {
  const stored = { width: 8, height: 4 };
  expect(shouldCopyOrientedBitmap({ orientation: 6, honorsFromImage: true, stored, decodedWidth: 4, decodedHeight: 8 })).toBe(true);
  expect(shouldCopyOrientedBitmap({ orientation: 6, honorsFromImage: true, stored, decodedWidth: 8, decodedHeight: 4 })).toBe(false);
  expect(shouldCopyOrientedBitmap({ orientation: 8, honorsFromImage: false, stored, decodedWidth: 4, decodedHeight: 8 })).toBe(true);
  expect(shouldCopyOrientedBitmap({ orientation: 8, honorsFromImage: false, stored, decodedWidth: 8, decodedHeight: 4 })).toBe(false);
  expect(shouldCopyOrientedBitmap({ orientation: 3, honorsFromImage: true, stored, decodedWidth: 8, decodedHeight: 4 })).toBe(true);
  expect(shouldCopyOrientedBitmap({ orientation: 3, honorsFromImage: false, stored, decodedWidth: 8, decodedHeight: 4 })).toBe(false);
  expect(shouldCopyOrientedBitmap({ orientation: 1, honorsFromImage: false, stored, decodedWidth: 8, decodedHeight: 4 })).toBe(true);
});

function raster(values: number[], width: number, height: number, orientation: ExifOrientation) {
  const plan = orientationTransform(orientation, width, height);
  const next = new Array<number>(values.length);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const dest = orientedPixel(orientation, x, y, width, height);
      expect(dest.x, `${orientation} ${x},${y}`).toBeGreaterThanOrEqual(0);
      expect(dest.y, `${orientation} ${x},${y}`).toBeGreaterThanOrEqual(0);
      expect(dest.x).toBeLessThan(plan.canvasWidth);
      expect(dest.y).toBeLessThan(plan.canvasHeight);
      next[dest.y * plan.canvasWidth + dest.x] = values[y * width + x]!;
    }
  }
  expect(new Set(next).size).toBe(values.length);
  return { width: plan.canvasWidth, height: plan.canvasHeight, values: next };
}
