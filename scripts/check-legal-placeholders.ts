import { findLegalPlaceholderHits, formatPlaceholderReport } from "../src/lib/legal/placeholders.ts";

const hits = findLegalPlaceholderHits();
console.log(formatPlaceholderReport(hits));
if (hits.length > 0) process.exit(1);
