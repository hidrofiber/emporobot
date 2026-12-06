import { serviceConfigFromEnv } from "../../../src/lib/analytics/service-role.ts";
import { sendConfiguredMail } from "../../../src/lib/enquiries/mail-transport.ts";
import { notifyOrigins, smtpFromEnv } from "../../../src/lib/enquiries/notify.ts";
import { handleModerationNotice } from "../../../src/lib/reports/moderation-handler.ts";
import type { MailTransport } from "../../../src/lib/waitlist/smtp.ts";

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

Deno.serve((request) => {
  const smtp = smtpFromEnv(read);
  return handleModerationNotice(request, {
    origins: notifyOrigins(read("NOTIFY_PURCHASE_ALLOWED_ORIGINS")),
    config: serviceConfigFromEnv(read),
    fetchImpl: fetch,
    smtp,
    sendMail: (mail) => {
      if (!smtp) return Promise.reject(new Error("smtp_off"));
      return sendConfiguredMail(smtp, mail, denoConnect);
    },
  });
});
