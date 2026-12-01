import { expect, test } from "vitest";
import { statusLabel } from "./copy";
import { formatEnquiryTime, listingHref, splitInbox, toInboxItem } from "./inbox";

const incoming = {
  id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  listing_id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  direction: "incoming",
  buyer_name: "Bea",
  buyer_email: "bea@example.com",
  seller_email: "seller-secret@example.com",
  listing_title: "Cobot",
  message: "Noch da?",
  status: "open",
  created_at: "2026-12-01T10:00:00.000Z",
};

test("the inbox drops seller email and keeps the buyer's contact only on incoming rows", () => {
  const row = toInboxItem(incoming);
  expect(row?.contactEmail).toBe("bea@example.com");
  expect(JSON.stringify(row)).not.toContain("seller-secret@example.com");
  const outgoing = toInboxItem({ ...incoming, direction: "outgoing", status: "accepted" });
  expect(outgoing?.contactEmail).toBeNull();
  expect(outgoing?.status).toBe("replied");
  expect(JSON.stringify(outgoing)).not.toContain("seller-secret");
  const split = splitInbox([incoming, { ...incoming, id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc", direction: "outgoing" }]);
  expect(split.incoming).toHaveLength(1);
  expect(split.outgoing).toHaveLength(1);
  expect(split.outgoing[0]?.contactEmail).toBeNull();
});

test("status labels use words and listing links stay on the live path", () => {
  expect(statusLabel("de", "open")).toBe("Offen");
  expect(statusLabel("en", "open")).toBe("Open");
  expect(statusLabel("de", "replied")).toBe("Beantwortet");
  expect(statusLabel("en", "replied")).toBe("Replied");
  expect(statusLabel("de", "closed")).toBe("Geschlossen");
  expect(statusLabel("en", "closed")).toBe("Closed");
  expect(listingHref("BBBBBBBB-BBBB-4BBB-8BBB-BBBBBBBBBBBB")).toBe("/angebot/?slug=bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb");
  expect(listingHref("javascript:alert(1)")).toBeNull();
  expect(formatEnquiryTime("de", "2026-12-01T10:00:00.000Z")).toContain("2026");
  expect(formatEnquiryTime("en", "not-a-date")).toBe("");
});
