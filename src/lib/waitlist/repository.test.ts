import { expect, test } from "vitest";
import type { ServiceConfig } from "../analytics/service-role";
import { createWaitlistRepository } from "./repository";
import { tokenHash } from "./tokens";

test("the repository writes the hash and never the plaintext token", async () => {
  const token = "plain-token-not-stored";
  const hash = await tokenHash(token);
  const calls: { url: string; method: string; body: string; authorization: string }[] = [];
  const fetchImpl: typeof fetch = async (input, init) => {
    const headers = new Headers(init?.headers);
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : "",
      authorization: headers.get("authorization") ?? "",
    });
    if (init?.method === "PATCH" && String(input).includes("confirm_token_hash")) {
      return new Response(JSON.stringify([{ email: "ada@example.com" }]), { status: 200 });
    }
    if (init?.method === "DELETE") return new Response(JSON.stringify([{ email: "ada@example.com" }]), { status: 200 });
    if (init?.method === "GET" && String(input).includes("confirm_sent_at=gte.")) {
      return new Response(JSON.stringify([{ email: "a@example.com" }]), { status: 200 });
    }
    if (init?.method === "GET") {
      return new Response(JSON.stringify([{ status: "pending", confirm_sent_at: null }]), { status: 200 });
    }
    return new Response(null, { status: 201 });
  };
  const config: ServiceConfig = {
    url: "https://example.supabase.co",
    serviceRoleKey: "test-service-key",
    fetchImpl,
  };
  const store = createWaitlistRepository(config);
  await store.upsertPending({
    email: "ada@example.com",
    locale: "de",
    consentVersion: "2026-11-30",
    consentTextSha256: "ab".repeat(32),
    consentAt: "2026-11-30T12:00:00.000Z",
    confirmTokenHash: hash,
    confirmTokenExpiresAt: "2026-12-02T12:00:00.000Z",
    confirmSentAt: "2026-11-30T12:00:00.000Z",
    unsubscribeTokenHash: hash,
    source: "web",
  });
  expect(await store.findByEmail("ada@example.com")).toEqual({ status: "pending", confirmSentAt: null });
  expect(await store.countSentSince("2026-11-30T11:00:00.000Z")).toBe(1);
  expect(
    await store.confirmByHash(hash, "2026-11-30T12:00:00.000Z"),
  ).toBe(true);
  expect(await store.deleteByUnsubscribeHash(hash)).toBe(true);

  const write = calls.find((call) => call.method === "POST");
  expect(write?.body).toContain(hash);
  expect(write?.body).not.toContain(token);
  expect(write?.authorization).toBe("Bearer test-service-key");
  const confirm = calls.find((call) => call.method === "PATCH" && call.url.includes("confirm_token_hash"));
  expect(confirm?.url).toContain("status=eq.pending");
  expect(confirm?.url).toContain("confirm_token_expires_at=gt.");
  expect(confirm?.body).not.toContain(token);
  const removed = calls.find((call) => call.method === "DELETE");
  expect(removed?.url).toContain(`unsubscribe_token_hash=eq.${hash}`);
  expect(removed?.url).not.toContain(token);
});
