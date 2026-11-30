import { expect, test } from "vitest";
import { FROM_ADDRESS, IONOS_SMTP_HOST, SMTP_PORT } from "./constants";
import type { SmtpSettings } from "./flags";
import { sendSmtps, SmtpError, type MailConnect, type MailTransport } from "./smtp";

const encoder = new TextEncoder();
const decoder = new TextDecoder();

test("SMTPS speaks AUTH LOGIN on port 465 and never puts the password in the message", async () => {
  const password = "test-pass-not-a-secret";
  const user = "support@emporobot.com";
  const script = scripted([
    "220 smtp.ionos.de ESMTP",
    "250-smtp.ionos.de\r\n250-AUTH LOGIN\r\n250 8BITMIME",
    "334 VXNlcm5hbWU6",
    "334 UGFzc3dvcmQ6",
    "235 Authentication succeeded",
    "250 OK",
    "250 OK",
    "354 Start mail input",
    "250 Queued",
    "221 Bye",
  ]);
  await sendSmtps(settings(password), {
    from: FROM_ADDRESS,
    to: "ada@example.com",
    subject: "Bitte bestätigen Sie Ihre E-Mail für Emporobot",
    text: "Bestätigen: https://emporobot.com/de/waitlist/confirm/?token=abc\n.\nZeile",
  }, script.connect);

  const written = script.written();
  expect(script.dials).toEqual([{ host: IONOS_SMTP_HOST, port: SMTP_PORT }]);
  expect(written).toContain("EHLO emporobot.com\r\n");
  expect(written).toContain("AUTH LOGIN\r\n");
  expect(written).toContain(`${btoa(user)}\r\n`);
  expect(written).toContain(`${btoa(password)}\r\n`);
  expect(written).toContain(`MAIL FROM:<${FROM_ADDRESS}>\r\n`);
  expect(written).toContain("RCPT TO:<ada@example.com>\r\n");
  expect(written).toContain("DATA\r\n");
  expect(written).toContain("https://emporobot.com/de/waitlist/confirm/?token=abc");
  expect(written).toContain("\r\n..\r\nZeile\r\n.\r\n");
  expect(written).not.toContain(password);
  expect(written).toContain("QUIT\r\n");
});

test("port 25 and 587 never open a socket", async () => {
  const script = scripted([]);
  await expect(sendSmtps({ ...settings("test-pass"), port: 587 }, mail(), script.connect)).rejects.toBeInstanceOf(
    SmtpError,
  );
  await expect(sendSmtps({ ...settings("test-pass"), port: 25 }, mail(), script.connect)).rejects.toMatchObject({
    message: "smtp_port",
  });
  expect(script.dials).toEqual([]);
});

function settings(pass: string): SmtpSettings {
  return {
    host: IONOS_SMTP_HOST,
    port: SMTP_PORT,
    user: "support@emporobot.com",
    pass,
    from: FROM_ADDRESS,
    siteUrl: "https://emporobot.com",
  };
}

function mail() {
  return {
    from: FROM_ADDRESS,
    to: "ada@example.com",
    subject: "Confirm",
    text: "Hello",
  };
}

function scripted(replies: string[]) {
  const chunks: Uint8Array[] = [];
  const dials: { host: string; port: number }[] = [];
  const queue = [...replies];
  const connect: MailConnect = async (host, port) => {
    dials.push({ host, port });
    const transport: MailTransport = {
      write: async (data) => {
        chunks.push(data);
      },
      read: async () => {
        const next = queue.shift();
        if (!next) return null;
        return encoder.encode(next.endsWith("\r\n") ? next : `${next}\r\n`);
      },
      close: async () => undefined,
    };
    return transport;
  };
  return {
    connect,
    dials,
    written: () => decoder.decode(concat(chunks)),
  };
}

function concat(chunks: Uint8Array[]) {
  const size = chunks.reduce((sum, chunk) => sum + chunk.byteLength, 0);
  const out = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}
