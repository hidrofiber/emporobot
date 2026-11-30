// Dünner Deno-Einstieg. Die Supabase-CLI bündelt die Importe mit esbuild.
// Die Logik liegt in src/lib/analytics und wird mit Vitest geprüft, ohne Deno.
import { ERROR_DAILY_CAP } from "../../../src/lib/analytics/constants.ts";
import { handleLogError } from "../../../src/lib/analytics/handle-log-error.ts";
import { allowedOriginSet } from "../../../src/lib/analytics/origin.ts";
import { createDailyCap } from "../../../src/lib/analytics/rate-limit.ts";
import { createSaltCache } from "../../../src/lib/analytics/salt-cache.ts";
import {
  createErrorLogStore,
  rotateAnalyticsSalt,
  serviceConfigFromEnv,
} from "../../../src/lib/analytics/service-role.ts";

declare const Deno: {
  serve: (handler: (request: Request) => Response | Promise<Response>) => void;
  env: { get(name: string): string | undefined };
};

const salts = createSaltCache();
const cap = createDailyCap(ERROR_DAILY_CAP);

function serviceConfig() {
  return serviceConfigFromEnv((name) => Deno.env.get(name));
}

Deno.serve((request) => {
  const config = serviceConfig();
  const store = config ? createErrorLogStore(config) : null;
  return handleLogError(request, {
    now: () => new Date(),
    origins: allowedOriginSet(Deno.env.get("ANALYTICS_ALLOWED_ORIGINS")),
    saltForDay: (day) => {
      if (!config) return Promise.reject(new Error("missing_env"));
      return salts.saltFor(day, (current) => rotateAnalyticsSalt(config, current));
    },
    allow: (hash, day) => cap.allow(hash, day),
    store: {
      findToday: (fingerprint, day) => store?.findToday(fingerprint, day) ?? Promise.reject(new Error("missing_env")),
      insert: (row, at) => store?.insert(row, at) ?? Promise.reject(new Error("missing_env")),
      bump: (id, count, lastSeenAt) => store?.bump(id, count, lastSeenAt) ?? Promise.reject(new Error("missing_env")),
    },
  });
});
