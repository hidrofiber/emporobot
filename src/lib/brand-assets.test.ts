import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";

const root = process.cwd();

function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return walk(full);
    return [full];
  });
}

test("there is no app/icon.svg, so the 16px favicon stays the raster file", () => {
  expect(existsSync(path.join(root, "src/app/icon.svg"))).toBe(false);
  expect(existsSync(path.join(root, "app/icon.svg"))).toBe(false);
  const svgIcons = walk(path.join(root, "src/app")).filter((file) => file.endsWith("icon.svg"));
  expect(svgIcons).toEqual([]);

  for (const file of ["favicon.ico", "icon.png", "apple-icon.png", "opengraph-image.png", "twitter-image.png"]) {
    expect(existsSync(path.join(root, "src/app", file)), file).toBe(true);
  }
  for (const file of ["opengraph-image-en.png", "twitter-image-en.png"]) {
    expect(existsSync(path.join(root, "public", file)), file).toBe(true);
  }
  expect(existsSync(path.join(root, "public/brand/lockup-dunkel.svg"))).toBe(true);
  expect(existsSync(path.join(root, "public/brand/lockup-hell.svg"))).toBe(true);
});

test("font licences stay in the repo and components do not hard-code hex colours", () => {
  for (const file of ["LICENSE-unbounded.txt", "LICENSE-manrope.txt", "LICENSE-geist-mono.txt"]) {
    const text = readFileSync(path.join(root, "src/fonts", file), "utf8");
    expect(text).toMatch(/SIL Open Font License/i);
  }

  const files = walk(path.join(root, "src")).filter(
    (file) =>
      /\.(tsx|ts)$/.test(file) &&
      !file.endsWith(`${path.sep}manifest.ts`) &&
      !file.includes(`${path.sep}illustrations${path.sep}`),
  );
  const hex = /#[0-9a-fA-F]{3,8}\b/;
  const hits = files.filter((file) => hex.test(readFileSync(file, "utf8")));
  expect(hits.map((file) => path.relative(root, file))).toEqual([]);
});
