const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type EnquiryField = "name" | "email" | "message" | "ack";

export type EnquiryDraft = {
  name: string;
  email: string;
  message: string;
  ack: boolean;
};

export type EnquiryIssues = Partial<Record<EnquiryField, "missing" | "invalid" | "long">>;

export type ValidEnquiry = {
  name: string;
  email: string;
  message: string;
};

const NAME_MAX = 200;
const MESSAGE_MAX = 4000;

export function enquiryIssues(draft: EnquiryDraft): EnquiryIssues {
  const issues: EnquiryIssues = {};
  const name = draft.name.trim();
  const email = draft.email.trim();
  const message = draft.message.trim();
  if (!name) issues.name = "missing";
  else if (name.length > NAME_MAX) issues.name = "long";
  if (!email) issues.email = "missing";
  else if (email.length > 254 || !EMAIL.test(email)) issues.email = "invalid";
  if (!message) issues.message = "missing";
  else if (message.length > MESSAGE_MAX) issues.message = "long";
  if (!draft.ack) issues.ack = "missing";
  return issues;
}

export function validEnquiry(draft: EnquiryDraft): ValidEnquiry | null {
  if (Object.keys(enquiryIssues(draft)).length > 0) return null;
  return {
    name: draft.name.trim(),
    email: draft.email.trim(),
    message: draft.message.trim(),
  };
}

export type EnquiryGate = "off" | "loading" | "sign-in" | "own" | "ready";

export function enquiryGate(input: {
  enabled: boolean;
  ready: boolean;
  userId: string | null;
  sellerId: string;
}): EnquiryGate {
  if (!input.enabled) return "off";
  if (!input.ready) return "loading";
  if (!input.userId) return "sign-in";
  if (input.sellerId && input.userId === input.sellerId) return "own";
  return "ready";
}

export type EnquiryReject = "rate_limited" | "own_listing" | "not_published" | "account_blocked" | "rejected";

export function enquiryReject(message: string): EnquiryReject {
  if (message.includes("rate_limited")) return "rate_limited";
  if (message.includes("own_listing")) return "own_listing";
  if (message.includes("not_published") || message.includes("seller_blocked")) return "not_published";
  if (message.includes("account_blocked")) return "account_blocked";
  return "rejected";
}

export type EnquiryInsert = {
  listing_id: string;
  buyer_id: string;
  buyer_name: string;
  buyer_email: string;
  message: string;
  mediator_ack: true;
  status: "open";
  delivery_country: string;
};

export function enquiryInsert(listingId: string, buyerId: string, enquiry: ValidEnquiry, country = ""): EnquiryInsert {
  return {
    listing_id: listingId,
    buyer_id: buyerId,
    buyer_name: enquiry.name,
    buyer_email: enquiry.email,
    message: enquiry.message,
    mediator_ack: true,
    status: "open",
    delivery_country: country.trim(),
  };
}

export async function commitPurchaseEnquiry(
  insert: (row: EnquiryInsert) => Promise<{ ok: true; id: string } | { ok: false; message: string }>,
  notify: (id: string) => Promise<void>,
  row: EnquiryInsert,
): Promise<{ ok: true; id: string } | { ok: false; reason: EnquiryReject }> {
  const saved = await insert(row);
  if (!saved.ok) return { ok: false, reason: enquiryReject(saved.message) };
  try {
    await notify(saved.id);
  } catch {
    // Die Anfrage bleibt gespeichert, auch wenn die E-Mail nicht hinausgeht.
  }
  return { ok: true, id: saved.id };
}
