import { expect, test } from "vitest";
import {
  REPORT_CATEGORIES,
  reportArgs,
  reportCopy,
  reportIssues,
  reportReceived,
  validReport,
} from "./validate";

const listing = "44444444-4444-4444-8444-444444444444";
const draft = {
  category: "counterfeit",
  statement: "Die Fotos stammen von einem anderen Angebot.",
  name: "Bea",
  email: "Bea@Example.com",
  goodFaith: true,
};

test("the report form requires the DSA fields and the good-faith declaration", () => {
  expect(
    reportIssues({ category: "", statement: "", name: "", email: "", goodFaith: false }),
  ).toEqual({
    category: "missing",
    statement: "missing",
    name: "missing",
    email: "missing",
    goodFaith: "missing",
  });
  expect(reportIssues({ ...draft, email: "keine-mail" }).email).toBe("invalid");
  expect(reportIssues({ ...draft, email: "" }).email).toBe("missing");
  expect(reportIssues(draft)).toEqual({});
  const report = validReport("de", draft);
  expect(report?.subject).toBe("Produktfälschung oder Betrug");
  expect(report?.email).toBe("bea@example.com");
  expect(reportArgs(listing, report!)).toEqual({
    p_listing_id: listing,
    p_subject: "Produktfälschung oder Betrug",
    p_statement: draft.statement,
    p_reporter_name: "Bea",
    p_reporter_email: "bea@example.com",
    p_good_faith: true,
    p_urgent: false,
    p_category: "counterfeit",
  });
  expect(validReport("en", { ...draft, category: "ip" })?.subject).toBe("Copyright or trademark");
});

test("report copy matches the DSA wording and the reference sentence", () => {
  expect(REPORT_CATEGORIES.map((item) => item.de)).toEqual([
    "Produktfälschung oder Betrug",
    "Verbotene oder gefährliche Güter",
    "Urheber- oder Markenrecht",
    "Kindesmissbrauch",
    "Produktsicherheit",
    "Sonstiges",
  ]);
  expect(REPORT_CATEGORIES.map((item) => item.en)).toEqual([
    "Counterfeit or fraud",
    "Prohibited or dangerous goods",
    "Copyright or trademark",
    "Child sexual abuse",
    "Product safety",
    "Other",
  ]);
  expect(reportIssues({ ...draft, category: "child_sexual_abuse", name: "", email: "" })).toEqual({});
  expect(reportIssues({ ...draft, category: "child_sexual_abuse", email: "keine-mail" }).email).toBe("invalid");
  expect(reportCopy("de").goodFaith).toBe(
    "Ich erkläre nach bestem Wissen und Gewissen, dass die Angaben in dieser Meldung zutreffend und vollständig sind (Art. 16 DSA).",
  );
  expect(reportCopy("en").goodFaith).toBe(
    "I declare, in good faith, that the information in this report is accurate and complete (Article 16 DSA).",
  );
  expect(reportCopy("de").open).toBe("Inserat melden");
  expect(reportCopy("en").open).toBe("Report listing");
  expect(reportCopy("de").unavailable).toBe("Noch nicht verfügbar");
  expect(reportCopy("en").unavailable).toBe("Not available yet");
  expect(reportReceived("de", "abc")).toBe("Die Meldung ist unter der Vorgangsnummer abc eingegangen.");
  expect(reportReceived("en", "abc")).toBe("The report has been received under reference abc.");
});
