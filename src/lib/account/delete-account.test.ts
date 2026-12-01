import { expect, test } from "vitest";
import { allowedOriginSet } from "@/lib/analytics/origin";
import {
  collectStoragePaths,
  deleteConfirmationAccepted,
  handleDeleteAccount,
  purgeAccount,
  type AccountPurge,
  type StorageEntry,
} from "./delete-account";

test("deletion requires the exact phrase and the checkbox", () => {
  expect(deleteConfirmationAccepted({ confirm: "LÖSCHEN", acknowledged: true })).toBe(true);
  expect(deleteConfirmationAccepted({ confirm: "DELETE", acknowledged: true })).toBe(true);
  expect(deleteConfirmationAccepted({ confirm: " löschen ", acknowledged: true })).toBe(false);
  expect(deleteConfirmationAccepted({ confirm: "LÖSCHEN", acknowledged: false })).toBe(false);
  expect(deleteConfirmationAccepted({ confirm: "DELETE", acknowledged: "true" })).toBe(false);
  expect(deleteConfirmationAccepted(null)).toBe(false);
});

test("storage removal stays under the user prefix and legal rows are anonymized, not dropped", async () => {
  const calls: string[] = [];
  const tree = new Map<string, StorageEntry[]>([
    ["user-1/", [{ name: "listing", folder: true }]],
    ["user-1/listing/", [{ name: "a.jpg", folder: false }, { name: "../secret.jpg", folder: false }]],
  ]);
  const purge: AccountPurge = {
    listStorage: async (prefix) => tree.get(prefix) ?? [],
    removeStorage: async (paths) => {
      calls.push(`remove:${paths.join(",")}`);
    },
    listingIds: async () => ["listing-1"],
    deletePurchaseRequests: async (userId, ids) => {
      calls.push(`requests:${userId}:${ids.join(",")}`);
    },
    anonymizeReports: async (email) => {
      calls.push(`reports:${email}`);
    },
    deleteListings: async (userId) => {
      calls.push(`listings:${userId}`);
    },
    deleteAuthUser: async (userId) => {
      calls.push(`auth:${userId}`);
    },
  };
  const paths = await collectStoragePaths((prefix) => purge.listStorage(prefix), "user-1");
  expect(paths).toEqual(["user-1/listing/a.jpg"]);
  await purgeAccount({ id: "user-1", email: "ada@example.com" }, purge);
  expect(calls).toEqual([
    "remove:user-1/listing/a.jpg",
    "requests:user-1:listing-1",
    "reports:ada@example.com",
    "listings:user-1",
    "auth:user-1",
  ]);
  expect(calls.join(" ")).not.toContain("admin_audit_log");
});

test("the handler rejects a missing confirmation and does not leak internals", async () => {
  const origins = allowedOriginSet(undefined);
  const denied = await handleDeleteAccount(new Request("https://emporobot.com/functions/v1/delete-account", { method: "POST" }), {
    origins,
    config: null,
    readUser: async () => null,
  });
  expect(denied.status).toBe(503);
  expect(await denied.json()).toEqual({ error: "unavailable" });

  const config = { url: "https://example.supabase.co", serviceRoleKey: "service-role-test" };
  const unconfirmed = await handleDeleteAccount(
    new Request("https://emporobot.com/functions/v1/delete-account", {
      method: "POST",
      headers: { authorization: "Bearer jwt", origin: "https://emporobot.com", "content-type": "application/json" },
      body: JSON.stringify({ confirm: "DELETE", acknowledged: false }),
    }),
    { origins, config, readUser: async () => ({ id: "user-1", email: "ada@example.com" }) },
  );
  expect(unconfirmed.status).toBe(400);
  expect(unconfirmed.headers.get("access-control-allow-origin")).toBe("https://emporobot.com");
  expect(JSON.stringify(await unconfirmed.json())).not.toContain("service-role");

  let purged = false;
  const ok = await handleDeleteAccount(
    new Request("https://emporobot.com/functions/v1/delete-account", {
      method: "POST",
      headers: { authorization: "Bearer jwt", origin: "https://evil.example", "content-type": "application/json" },
      body: JSON.stringify({ confirm: "LÖSCHEN", acknowledged: true }),
    }),
    {
      origins,
      config,
      readUser: async (jwt) => (jwt === "jwt" ? { id: "user-1", email: "ada@example.com" } : null),
      purge: {
        listStorage: async () => [],
        removeStorage: async () => undefined,
        listingIds: async () => [],
        deletePurchaseRequests: async () => undefined,
        anonymizeReports: async () => undefined,
        deleteListings: async () => undefined,
        deleteAuthUser: async () => {
          purged = true;
        },
      },
    },
  );
  expect(ok.status).toBe(200);
  expect(ok.headers.get("access-control-allow-origin")).toBeNull();
  expect(purged).toBe(true);
});
