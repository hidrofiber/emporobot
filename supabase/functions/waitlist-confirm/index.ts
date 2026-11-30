// Dünner Deno-Einstieg. Die Logik liegt in src/lib/waitlist und wird mit Vitest geprüft.
import { allowedOriginSet } from "../../../src/lib/analytics/origin.ts";
import { serviceConfigFromEnv } from "../../../src/lib/analytics/service-role.ts";
import { doiEnabled } from "../../../src/lib/waitlist/flags.ts";
import { handleConfirm } from "../../../src/lib/waitlist/handle-confirm.ts";
import { createWaitlistRepository } from "../../../src/lib/waitlist/repository.ts";
import type { WaitlistDoiStore } from "../../../src/lib/waitlist/doi-store.ts";

declare const Deno: {
  serve: (handler: (request: Request) => Response | Promise<Response>) => void;
  env: { get(name: string): string | undefined };
};

function read(name: string) {
  return Deno.env.get(name);
}

const missingStore: WaitlistDoiStore = {
  findByEmail: () => Promise.reject(new Error("missing_env")),
  countSentSince: () => Promise.reject(new Error("missing_env")),
  upsertPending: () => Promise.reject(new Error("missing_env")),
  clearPendingTokens: () => Promise.reject(new Error("missing_env")),
  confirmByHash: () => Promise.reject(new Error("missing_env")),
  deleteByUnsubscribeHash: () => Promise.reject(new Error("missing_env")),
};

Deno.serve((request) => {
  const config = serviceConfigFromEnv(read);
  return handleConfirm(request, {
    now: () => new Date(),
    origins: allowedOriginSet(read("WAITLIST_ALLOWED_ORIGINS")),
    doiEnabled: doiEnabled(read),
    store: config ? createWaitlistRepository(config) : missingStore,
  });
});
