import { expect, test } from "vitest";
import { enquiryCopy, unavailableLabel } from "./copy";
import {
  commitPurchaseEnquiry,
  enquiryGate,
  enquiryInsert,
  enquiryIssues,
  enquiryReject,
  validEnquiry,
} from "./validate";

const draft = {
  name: "Bea",
  email: "bea@example.com",
  message: "Ist der Roboter noch da?",
  ack: true,
};

test("enquiry fields report visible problems and clear when the value is valid", () => {
  expect(enquiryIssues({ name: "", email: "", message: "", ack: false })).toEqual({
    name: "missing",
    email: "missing",
    message: "missing",
    ack: "missing",
  });
  expect(enquiryIssues({ ...draft, email: "keine-mail" }).email).toBe("invalid");
  expect(enquiryIssues({ ...draft, name: "a".repeat(201) }).name).toBe("long");
  expect(enquiryIssues({ ...draft, message: "a".repeat(4001) }).message).toBe("long");
  expect(enquiryIssues(draft)).toEqual({});
  expect(validEnquiry({ ...draft, name: " Bea " })).toEqual({
    name: "Bea",
    email: "bea@example.com",
    message: "Ist der Roboter noch da?",
  });
});

test("the enquiry gate separates off, sign-in and the seller's own listing", () => {
  expect(enquiryGate({ enabled: false, ready: true, userId: null, sellerId: "seller" })).toBe("off");
  expect(enquiryGate({ enabled: true, ready: false, userId: null, sellerId: "seller" })).toBe("loading");
  expect(enquiryGate({ enabled: true, ready: true, userId: null, sellerId: "seller" })).toBe("sign-in");
  expect(enquiryGate({ enabled: true, ready: true, userId: "seller", sellerId: "seller" })).toBe("own");
  expect(enquiryGate({ enabled: true, ready: true, userId: "buyer", sellerId: "seller" })).toBe("ready");
  expect(unavailableLabel("de")).toBe("Noch nicht verfügbar");
  expect(unavailableLabel("en")).toBe("Not available yet");
  expect(enquiryCopy("de").send).toBe("Kaufanfrage senden");
  expect(enquiryCopy("en").send).toBe("Send purchase enquiry");
  expect(enquiryCopy("de").own).toBe("Das ist dein eigenes Inserat");
  expect(enquiryCopy("en").own).toBe("This is your own listing");
  expect(enquiryCopy("de").incomingEmpty).toBe("Noch keine eingehenden Kaufanfragen");
  expect(enquiryCopy("de").outgoingEmpty).toBe("Noch keine gesendeten Kaufanfragen");
});

test("a saved enquiry stays saved when the notification fails", async () => {
  const row = enquiryInsert("listing-1", "buyer-1", validEnquiry(draft)!);
  expect(row).toMatchObject({ status: "open", mediator_ack: true, buyer_id: "buyer-1" });
  expect(row).not.toHaveProperty("seller_email");
  let notified = false;
  const saved = await commitPurchaseEnquiry(
    async () => ({ ok: true, id: "request-1" }),
    async () => {
      notified = true;
      throw new Error("smtp down");
    },
    row,
  );
  expect(saved).toEqual({ ok: true, id: "request-1" });
  expect(notified).toBe(true);
  const limited = await commitPurchaseEnquiry(async () => ({ ok: false, message: "rate_limited" }), async () => undefined, row);
  expect(limited).toEqual({ ok: false, reason: "rate_limited" });
  expect(enquiryReject("own_listing")).toBe("own_listing");
  expect(enquiryReject("seller_blocked")).toBe("not_published");
});
