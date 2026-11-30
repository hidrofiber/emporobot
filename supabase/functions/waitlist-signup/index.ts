// Dünner Deno-Einstieg. Die Supabase-CLI bündelt die Importe mit esbuild.
// Die Logik liegt in src/lib/waitlist und wird mit Vitest geprüft, ohne Deno.
import { allowedOriginSet } from "../../../src/lib/analytics/origin.ts";
import { serviceConfigFromEnv } from "../../../src/lib/analytics/service-role.ts";
import { FROM_ADDRESS } from "../../../src/lib/waitlist/constants.ts";
import { doiEnabled, smtpSettings } from "../../../src/lib/waitlist/flags.ts";
import { handleSignup } from "../../../src/lib/waitlist/handle-signup.ts";
import { createWaitlistRepository } from "../../../src/lib/waitlist/repository.ts";
import { sendSmtps, type MailTransport } from "../../../src/lib/waitlist/smtp.ts";
import type { WaitlistDoiStore } from "../../../src/lib/waitlist/doi-store.ts";

declare const Deno: {
  serve: (handler: (request: Request) => Response | Promise<Response>) => void;
  env: { get(name: string): string | undefined };
  connectTls(options: { hostname: string; port: number }): Promise<{
    read(buffer: Uint8Array): Promise<number | null>;
    write(buffer: Uint8Array): Promise<number>;
    close(): void;
  }>;
};

function read(name: string) {
  return Deno.env.get(name);
}

function denoConnect(host: string, port: number): Promise<MailTransport> {
  if (port !== 465) return Promise.reject(new Error("smtp_port"));
  return Deno.connectTls({ hostname: host, port }).then((conn) => ({
    write: async (data) => {
      await conn.write(data);
    },
    read: async () => {
      const buffer = new Uint8Array(4096);
      const size = await conn.read(buffer);
      if (size == null || size === 0) return null;
      return buffer.slice(0, size);
    },
    close: async () => {
      conn.close();
    },
  }));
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
  const smtp = smtpSettings(read);
  return handleSignup(request, {
    now: () => new Date(),
    origins: allowedOriginSet(read("WAITLIST_ALLOWED_ORIGINS")),
    doiEnabled: doiEnabled(read),
    mailReady: smtp != null,
    siteUrl: smtp?.siteUrl ?? "",
    from: FROM_ADDRESS,
    store: config ? createWaitlistRepository(config) : missingStore,
    send: (mail) => {
      if (!smtp) return Promise.reject(new Error("smtp_off"));
      return sendSmtps(smtp, mail, denoConnect);
    },
  });
});
