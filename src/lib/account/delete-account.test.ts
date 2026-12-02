import { expect, test } from "vitest";
import { allowedOriginSet } from "@/lib/analytics/origin";
import {
  collectStoragePaths,
  createAccountPurge,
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
    isLastOwner: async () => false,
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
        isLastOwner: async () => false,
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

test("the last owner is refused and nobody else is blocked", async () => {
  const origins = allowedOriginSet(undefined);
  const config = { url: "https://example.supabase.co", serviceRoleKey: "service-role-test" };
  const calls: string[] = [];
  function purge(lastOwner: boolean): AccountPurge {
    return {
      isLastOwner: async () => lastOwner,
      listStorage: async () => [],
      removeStorage: async () => {
        calls.push("remove");
      },
      listingIds: async () => [],
      deletePurchaseRequests: async () => {
        calls.push("requests");
      },
      anonymizeReports: async () => {
        calls.push("reports");
      },
      deleteListings: async () => {
        calls.push("listings");
      },
      deleteAuthUser: async () => {
        calls.push("auth");
      },
    };
  }
  async function post(lastOwner: boolean) {
    return handleDeleteAccount(
      new Request("https://emporobot.com/functions/v1/delete-account", {
        method: "POST",
        headers: { authorization: "Bearer jwt", origin: "https://emporobot.com", "content-type": "application/json" },
        body: JSON.stringify({ confirm: "DELETE", acknowledged: true }),
      }),
      {
        origins,
        config,
        readUser: async () => ({ id: "owner-1", email: "owner@example.com" }),
        purge: purge(lastOwner),
      },
    );
  }

  const blocked = await post(true);
  expect(blocked.status).toBe(409);
  const body = await blocked.json();
  expect(body).toEqual({ error: "last_owner", message: "The last owner cannot be deleted." });
  expect(JSON.stringify(body)).not.toContain("owner-1");
  expect(calls).toEqual([]);

  const withSecondOwner = await post(false);
  expect(withSecondOwner.status).toBe(200);
  expect(calls).toEqual(["requests", "reports", "listings", "auth"]);
  calls.length = 0;
  const member = await post(false);
  expect(member.status).toBe(200);
  expect(calls).toEqual(["requests", "reports", "listings", "auth"]);
});

test("only the sole owner is treated as the last owner", async () => {
  async function detect(rows: { user_id: string }[], userId: string) {
    const fetchImpl: typeof fetch = async () => new Response(JSON.stringify(rows), { status: 200 });
    const purge = createAccountPurge({
      url: "https://example.supabase.co",
      serviceRoleKey: "service-role-test",
      fetchImpl,
    });
    return purge.isLastOwner(userId);
  }
  expect(await detect([{ user_id: "owner-1" }], "owner-1")).toBe(true);
  expect(await detect([{ user_id: "owner-1" }, { user_id: "owner-2" }], "owner-1")).toBe(false);
  expect(await detect([{ user_id: "owner-1" }], "member-1")).toBe(false);
});

test("storage removal sends a prefixes object, skips an empty list, and batches at 1000", async () => {
  const calls: { method: string; url: string; body: string; contentType: string }[] = [];
  const fetchImpl: typeof fetch = async (input, init) => {
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : "";
    calls.push({
      method: init?.method ?? "GET",
      url: String(input),
      body,
      contentType: headers.get("content-type") ?? "",
    });
    const parsed = body ? (JSON.parse(body) as { prefixes?: unknown }) : null;
    const prefixes = parsed && !Array.isArray(parsed) && Array.isArray(parsed.prefixes) ? parsed.prefixes : [];
    return new Response(
      JSON.stringify(prefixes.map((name) => ({ name, id: "eaa8bdb5-2e00-4767-b5a9-d2502efe2196" }))),
      { status: 200, headers: { "content-type": "application/json" } },
    );
  };
  const purge = createAccountPurge({
    url: "https://example.supabase.co",
    serviceRoleKey: "service-role-test",
    fetchImpl,
  });

  await purge.removeStorage([]);
  expect(calls).toEqual([]);

  await purge.removeStorage(["user-1/listing/a.jpg"]);
  expect(calls).toHaveLength(1);
  expect(calls[0]).toMatchObject({
    method: "DELETE",
    url: "https://example.supabase.co/storage/v1/object/listing-images",
    contentType: "application/json",
  });
  expect(calls[0]?.body.startsWith("[")).toBe(false);
  expect(JSON.parse(calls[0]?.body ?? "null")).toEqual({ prefixes: ["user-1/listing/a.jpg"] });

  calls.length = 0;
  const paths = Array.from({ length: 1001 }, (_, index) => `user-1/${index}.jpg`);
  await purge.removeStorage(paths);
  expect(calls).toHaveLength(2);
  const sent = calls.map((call) => {
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe("https://example.supabase.co/storage/v1/object/listing-images");
    expect(call.body.startsWith("{")).toBe(true);
    const parsed = JSON.parse(call.body) as unknown;
    expect(Array.isArray(parsed)).toBe(false);
    expect(parsed).toEqual({ prefixes: expect.any(Array) });
    return (parsed as { prefixes: string[] }).prefixes;
  });
  expect(sent.map((prefixes) => prefixes.length)).toEqual([1000, 1]);
  expect(sent.flat()).toEqual(paths);
});

test("storage removal drops blank paths and duplicates before it batches", async () => {
  const calls: string[] = [];
  const fetchImpl: typeof fetch = async (_input, init) => {
    const body = typeof init?.body === "string" ? init.body : "";
    calls.push(body);
    const parsed = JSON.parse(body) as { prefixes?: unknown };
    const prefixes = Array.isArray(parsed.prefixes) ? parsed.prefixes : [];
    return new Response(
      JSON.stringify(prefixes.map((name) => ({ name }))),
      { status: 200, headers: { "content-type": "application/json" } },
    );
  };
  const purge = createAccountPurge({
    url: "https://example.supabase.co",
    serviceRoleKey: "service-role-test",
    fetchImpl,
  });

  await purge.removeStorage(["", "  ", "a.jpg", "a.jpg", " a.jpg "]);
  expect(calls).toEqual([JSON.stringify({ prefixes: ["a.jpg"] })]);

  calls.length = 0;
  await purge.removeStorage(["", " ", "\t"]);
  expect(calls).toEqual([]);

  const noisy = ["", "  ", ...Array.from({ length: 1001 }, () => "a.jpg"), "  b.jpg  ", "b.jpg"];
  await purge.removeStorage(noisy);
  expect(calls).toHaveLength(1);
  expect(JSON.parse(calls[0] ?? "null")).toEqual({ prefixes: ["a.jpg", "b.jpg"] });
});

test("storage removal accepts the object array and rejects storage error objects without leaking them", async () => {
  const origins = allowedOriginSet(undefined);
  const seen: string[] = [];
  let authDeleted = false;
  const fetchImpl: typeof fetch = async (input, init) => {
    const url = String(input);
    const body = typeof init?.body === "string" ? init.body : "";
    if (init?.method === "DELETE" && url.endsWith("/storage/v1/object/listing-images")) {
      seen.push(body);
      return new Response(
        JSON.stringify({ statusCode: 400, error: "Bad Request", message: "body must be object" }),
        { status: 400, headers: { "content-type": "application/json" } },
      );
    }
    if (url.endsWith("/auth/v1/admin/users/user-1")) {
      authDeleted = true;
      return new Response(null, { status: 200 });
    }
    if (url.includes("/rest/v1/user_roles")) return new Response(JSON.stringify([{ user_id: "owner-2" }]), { status: 200 });
    if (url.includes("/storage/v1/object/list/listing-images")) {
      return new Response(JSON.stringify([{ name: "a.jpg", id: "file" }]), { status: 200 });
    }
    if (url.includes("/rest/v1/")) return new Response(JSON.stringify([]), { status: 200 });
    return new Response(JSON.stringify({ error: "unexpected" }), { status: 500 });
  };
  const config = { url: "https://example.supabase.co", serviceRoleKey: "service-role-test", fetchImpl };
  const failed = await handleDeleteAccount(
    new Request("https://emporobot.com/functions/v1/delete-account", {
      method: "POST",
      headers: { authorization: "Bearer jwt", origin: "https://emporobot.com", "content-type": "application/json" },
      body: JSON.stringify({ confirm: "DELETE", acknowledged: true }),
    }),
    { origins, config, readUser: async () => ({ id: "user-1", email: "ada@example.com" }) },
  );
  expect(seen).toEqual([JSON.stringify({ prefixes: ["user-1/a.jpg"] })]);
  expect(Array.isArray(JSON.parse(seen[0] ?? "null"))).toBe(false);
  expect(failed.status).toBe(500);
  expect(await failed.json()).toEqual({ error: "unavailable" });
  expect(authDeleted).toBe(false);

  let batches = 0;
  const limited = createAccountPurge({
    ...config,
    fetchImpl: async () => {
      batches += 1;
      return new Response(
        JSON.stringify({
          statusCode: "400",
          error: "InvalidRequest",
          message: "Bulk object requests are limited to 1000 objects per request.",
        }),
        { status: 400 },
      );
    },
  });
  await expect(
    limited.removeStorage(Array.from({ length: 1001 }, (_, index) => `user-1/${index}.jpg`)),
  ).rejects.toThrow("storage_failed");
  expect(batches).toBe(1);

  const notArray = createAccountPurge({
    ...config,
    fetchImpl: async () => new Response(JSON.stringify({ name: "user-1/a.jpg" }), { status: 200 }),
  });
  await expect(notArray.removeStorage(["user-1/a.jpg"])).rejects.toThrow("storage_failed");

  const notJson = createAccountPurge({
    ...config,
    fetchImpl: async () => new Response("deleted", { status: 200 }),
  });
  await expect(notJson.removeStorage(["user-1/a.jpg"])).rejects.toThrow("storage_failed");

  const gone = createAccountPurge({
    ...config,
    fetchImpl: async () => new Response(JSON.stringify([]), { status: 200 }),
  });
  await expect(gone.removeStorage(["user-1/missing.jpg"])).resolves.toBeUndefined();
});

test("storage cleanup reads every page", async () => {
  const offsets: number[] = [];
  const fetchImpl: typeof fetch = async (_input, init) => {
    const body = JSON.parse(String(init?.body ?? "{}")) as { offset?: number };
    const offset = body.offset ?? 0;
    offsets.push(offset);
    const count = offset === 0 ? 1000 : 3;
    const rows = Array.from({ length: count }, (_, index) => ({ name: `f-${offset + index}.jpg`, id: "file" }));
    return new Response(JSON.stringify(rows), { status: 200 });
  };
  const purge = createAccountPurge({
    url: "https://example.supabase.co",
    serviceRoleKey: "service-role-test",
    fetchImpl,
  });
  const rows = await purge.listStorage("user-1/");
  expect(offsets).toEqual([0, 1000]);
  expect(rows).toHaveLength(1003);
  expect(rows[0]?.name).toBe("f-0.jpg");
  expect(rows[1002]?.name).toBe("f-1002.jpg");
});
