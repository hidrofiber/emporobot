import { IONOS_SMTP_HOST, SMTP_PORT } from "./constants";
import type { OutboundMail } from "./mail";

export type MailTransport = {
  write(data: Uint8Array): Promise<void>;
  read(): Promise<Uint8Array | null>;
  close(): Promise<void>;
};

export type MailConnect = (host: string, port: number) => Promise<MailTransport>;

export class SmtpError extends Error {
  constructor(code: "smtp_port" | "smtp_host" | "smtp_greeting" | "smtp_reply" | "smtp_refused" | "smtp_closed") {
    super(code);
    this.name = "SmtpError";
  }
}

const encoder = new TextEncoder();
const decoder = new TextDecoder();

type SmtpAuth = {
  host: string;
  port: number;
  user: string;
  pass: string;
};

/** SMTPS auf Port 465. Der Klartext des Passworts verlässt diese Funktion nur als Base64 im AUTH. */
export async function sendSmtps(auth: SmtpAuth, mail: OutboundMail, connect: MailConnect): Promise<void> {
  if (auth.port !== SMTP_PORT) throw new SmtpError("smtp_port");
  if (auth.host !== IONOS_SMTP_HOST) throw new SmtpError("smtp_host");
  const transport = await connect(auth.host, auth.port);
  const session = new Session(transport);
  try {
    const greeting = await session.reply();
    if (greeting !== 220) throw new SmtpError("smtp_greeting");
    await session.command("EHLO emporobot.com", 250);
    await session.command("AUTH LOGIN", 334);
    await session.command(base64(auth.user), 334);
    await session.command(base64(auth.pass), 235);
    await session.command(`MAIL FROM:<${mail.from}>`, 250);
    await session.command(`RCPT TO:<${mail.to}>`, 250);
    await session.command("DATA", 354);
    await session.writeRaw(renderData(mail));
    await session.expect(250);
    await session.command("QUIT", 221);
  } finally {
    await transport.close().catch(() => undefined);
  }
}

function renderData(mail: OutboundMail): string {
  const body = mail.text
    .replaceAll("\r\n", "\n")
    .split("\n")
    .map((line) => (line.startsWith(".") ? `.${line}` : line))
    .join("\r\n");
  const headers = [
    `From: Emporobot <${mail.from}>`,
    `To: <${mail.to}>`,
    `Subject: ${encodeSubject(mail.subject)}`,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=utf-8",
    "Content-Transfer-Encoding: 8bit",
  ].join("\r\n");
  return `${headers}\r\n\r\n${body}\r\n.\r\n`;
}

function encodeSubject(subject: string): string {
  const bytes = encoder.encode(subject);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return `=?UTF-8?B?${btoa(binary)}?=`;
}

function base64(value: string): string {
  const bytes = encoder.encode(value);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

class Session {
  private pending = "";

  constructor(private transport: MailTransport) {}

  async command(line: string, expected: number) {
    await this.writeRaw(`${line}\r\n`);
    await this.expect(expected);
  }

  async writeRaw(text: string) {
    await this.transport.write(encoder.encode(text));
  }

  async expect(expected: number) {
    const code = await this.reply();
    if (code !== expected) throw new SmtpError("smtp_refused");
  }

  async reply(): Promise<number> {
    while (true) {
      const line = await this.line();
      if (!/^\d{3}[ -]/.test(line) && !/^\d{3}$/.test(line)) throw new SmtpError("smtp_reply");
      const code = Number(line.slice(0, 3));
      const mark = line[3] ?? " ";
      if (mark === " ") return code;
      if (mark !== "-") throw new SmtpError("smtp_reply");
    }
  }

  private async line(): Promise<string> {
    while (true) {
      const at = this.pending.indexOf("\r\n");
      if (at >= 0) {
        const line = this.pending.slice(0, at);
        this.pending = this.pending.slice(at + 2);
        return line;
      }
      const chunk = await this.transport.read();
      if (!chunk || chunk.byteLength === 0) throw new SmtpError("smtp_closed");
      this.pending += decoder.decode(chunk);
    }
  }
}
