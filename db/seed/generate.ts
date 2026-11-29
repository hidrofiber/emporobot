import { mkdir, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SAMPLE_LISTINGS, sampleId } from "./catalog.ts";
import { renderSeedSql } from "./sql.ts";
import { renderSnapshotModule } from "./snapshot.ts";
import { placeholderSvg } from "./svg.ts";

const root = fileURLToPath(new URL("../..", import.meta.url));

async function main() {
  await writeFile(path.join(root, "supabase/seed.sql"), renderSeedSql(), "utf8");
  await mkdir(path.join(root, "src/data"), { recursive: true });
  await writeFile(path.join(root, "src/data/sample-catalog.ts"), renderSnapshotModule(), "utf8");

  const sampleDir = path.join(root, "public/sample");
  await mkdir(sampleDir, { recursive: true });
  const keep = new Set<string>();
  for (const listing of SAMPLE_LISTINGS) {
    const filename = `${sampleId("d", listing.n)}.svg`;
    keep.add(filename);
    await writeFile(path.join(sampleDir, filename), placeholderSvg(listing.title, listing.n), "utf8");
  }
  for (const name of await readdir(sampleDir)) {
    if (name.endsWith(".svg") && !keep.has(name)) {
      await rm(path.join(sampleDir, name));
    }
  }
}

await main();
