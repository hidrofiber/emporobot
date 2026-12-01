import { expect, test } from "vitest";
import { csvCell, toCsv } from "./csv";

test("csv cells escape quotes, breaks and formula injection", () => {
  expect(csvCell("ada@example.com")).toBe("ada@example.com");
  expect(csvCell('say "hi"')).toBe('"say ""hi"""');
  expect(csvCell("a\nb")).toBe('"a\nb"');
  expect(csvCell('=HYPERLINK("http://example.test")')).toBe(`"'=HYPERLINK(""http://example.test"")"`);
  expect(csvCell("+1")).toBe("'+1");
  expect(csvCell("-1")).toBe("'-1");
  expect(csvCell("@cmd")).toBe("'@cmd");
  expect(csvCell(" =1+1")).toBe("' =1+1");
  expect(csvCell("  +CMD")).toBe("'  +CMD");
  expect(csvCell("   -1")).toBe("'   -1");
  expect(csvCell(" @SUM(A1)")).toBe("' @SUM(A1)");
  expect(csvCell("\t=1")).toBe("'\t=1");
  expect(csvCell("\r=1")).toBe("\"'\r=1\"");
  expect(toCsv(["email"], [["=1+1"]]).startsWith("\uFEFF")).toBe(true);
  expect(toCsv(["email"], [["=1+1"]])).toContain("'=1+1");
});
