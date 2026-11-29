import { expect, test } from "vitest";
import { handleWaitlistPost, isAllowedOrigin } from "./handle-post";
import { createMemoryStore } from "./store";

function jsonRequest(body: unknown, headers?: HeadersInit) {
  return new Request("http://127.0.0.1:3847/api/waitlist", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

const signup = {
  email: "ada@emporobot.com",
  consent: true,
  locale: "en" as const,
  role: "kaeufer" as const,
};

test("stores a valid JSON signup", async () => {
  const store = createMemoryStore();
  const response = await handleWaitlistPost(jsonRequest(signup), store);
  expect(response.status).toBe(201);
  await expect(response.json()).resolves.toEqual({ ok: true, status: "created" });
  expect(await store.add({ ...signup, role: "kaeufer", createdAt: "later" })).toBe("duplicate");
});

test("reports a duplicate without creating a second entry", async () => {
  const store = createMemoryStore();
  await handleWaitlistPost(jsonRequest(signup), store);
  const response = await handleWaitlistPost(jsonRequest(signup), store);
  expect(response.status).toBe(200);
  await expect(response.json()).resolves.toEqual({ ok: true, status: "duplicate" });
});

test("returns field errors and does not store an invalid signup", async () => {
  const store = createMemoryStore();
  const response = await handleWaitlistPost(jsonRequest({ email: "nope", locale: "de" }), store);
  expect(response.status).toBe(400);
  const body = await response.json();
  expect(body.ok).toBe(false);
  expect(body.errors.email).toBe("invalid_email");
  expect(body.errors.consent).toBe("consent_required");
  expect(await store.add({ email: "nope", role: null, locale: "de", createdAt: "now" })).toBe("created");
});

test("does not store a honeypot submission and pretends it succeeded", async () => {
  const store = createMemoryStore();
  const response = await handleWaitlistPost(
    jsonRequest({ ...signup, company_url: "https://spam.example" }),
    store,
  );
  expect(response.status).toBe(200);
  await expect(response.json()).resolves.toEqual({ ok: true, status: "created" });
  expect(await store.add({ email: signup.email, role: "kaeufer", locale: "en", createdAt: "now" })).toBe("created");
});

test("redirects a classic form post back to the locale page", async () => {
  const body = new URLSearchParams({
    email: "ada@emporobot.com",
    consent: "on",
    locale: "de",
    role: "verkaeufer",
  });
  const response = await handleWaitlistPost(
    new Request("http://127.0.0.1:3847/api/waitlist", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body,
    }),
    createMemoryStore(),
  );
  expect(response.status).toBe(303);
  expect(response.headers.get("location")).toBe(
    "http://127.0.0.1:3847/de?waitlist=created#waitlist",
  );
});

test("rejects a cross-site origin", async () => {
  const request = jsonRequest(signup, { origin: "https://evil.example" });
  expect(isAllowedOrigin(request)).toBe(false);
  const response = await handleWaitlistPost(request, createMemoryStore());
  expect(response.status).toBe(403);
});
