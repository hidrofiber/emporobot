/**
 * Server-Einstieg für später, wenn die Warteliste wieder einen Endpunkt hat.
 * Der statische Export hängt diese Funktion nicht ein.
 */
import { isLocale, type Locale } from "@/i18n/routing";
import type { WaitlistStore } from "./store";
import { validateWaitlist, type FieldErrors } from "./validate";

type SuccessBody = { ok: true; status: "created" | "duplicate" };
type ErrorBody = { ok: false; errors: FieldErrors };

const NO_STORE = { "cache-control": "no-store" };

function localeFrom(raw: unknown): Locale {
  if (raw && typeof raw === "object" && "locale" in raw) {
    const value = (raw as { locale: unknown }).locale;
    if (typeof value === "string" && isLocale(value)) return value;
  }
  return "de";
}

export function isAllowedOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === new URL(request.url).host;
  } catch {
    return false;
  }
}

async function readPayload(request: Request) {
  const contentType = request.headers.get("content-type") ?? "";
  const form =
    contentType.includes("application/x-www-form-urlencoded") ||
    contentType.includes("multipart/form-data");

  if (form) {
    const data = await request.formData();
    const value = (key: string) => {
      const field = data.get(key);
      return typeof field === "string" ? field : null;
    };
    return {
      form: true,
      raw: {
        email: value("email"),
        role: value("role"),
        consent: value("consent"),
        company_url: value("company_url"),
        locale: value("locale"),
      },
    };
  }

  const text = await request.text();
  if (!text || text.length > 10_000) return { form: false, raw: null };
  try {
    return { form: false, raw: JSON.parse(text) as unknown };
  } catch {
    return { form: false, raw: null };
  }
}

function json(body: SuccessBody | ErrorBody, status: number) {
  return Response.json(body, { status, headers: NO_STORE });
}

function redirectTo(request: Request, locale: Locale, code: string) {
  const target = new URL(`/${locale}`, request.url);
  target.searchParams.set("waitlist", code);
  target.hash = "waitlist";
  return Response.redirect(target, 303);
}

function respond(
  request: Request,
  form: boolean,
  locale: Locale,
  body: SuccessBody | ErrorBody,
  status: number,
  code: string,
) {
  if (form) return redirectTo(request, locale, code);
  return json(body, status);
}

export async function handleWaitlistPost(request: Request, store: WaitlistStore) {
  if (!isAllowedOrigin(request)) {
    return json({ ok: false, errors: { form: "forbidden" } }, 403);
  }

  const { form, raw } = await readPayload(request);
  const locale = localeFrom(raw);
  const result = validateWaitlist(raw);

  if (result.ok && result.spam) {
    return respond(request, form, locale, { ok: true, status: "created" }, 200, "created");
  }

  if (!result.ok) {
    return respond(
      request,
      form,
      locale,
      { ok: false, errors: result.errors },
      400,
      "invalid",
    );
  }

  try {
    const status = await store.add({
      email: result.value.email,
      role: result.value.role,
      locale: result.value.locale,
      createdAt: new Date().toISOString(),
    });
    return respond(
      request,
      form,
      result.value.locale,
      { ok: true, status },
      status === "created" ? 201 : 200,
      status,
    );
  } catch {
    return respond(
      request,
      form,
      result.value.locale,
      { ok: false, errors: { form: "unavailable" } },
      500,
      "unavailable",
    );
  }
}
