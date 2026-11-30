// Dünner Deno-Einstieg. Die Supabase-CLI bündelt die Importe mit esbuild.
// Die Logik liegt in src/lib/analytics und wird mit Vitest geprüft, ohne Deno.
import { countryFromDefaultTable } from "../../../src/lib/analytics/geo/dbip.ts";
import { handleTrack } from "../../../src/lib/analytics/handle-track.ts";
import { allowedOriginSet } from "../../../src/lib/analytics/origin.ts";
import { createSaltCache } from "../../../src/lib/analytics/salt-cache.ts";
import {
  recordAnalyticsEvent,
  rotateAnalyticsSalt,
  serviceConfigFromEnv,
} from "../../../src/lib/analytics/service-role.ts";

declare const Deno: {
  serve: (handler: (request: Request) => Response | Promise<Response>) => void;
  env: { get(name: string): string | undefined };
};

const salts = createSaltCache();

function serviceConfig() {
  return serviceConfigFromEnv((name) => Deno.env.get(name));
}

Deno.serve((request) =>
  handleTrack(request, {
    now: () => new Date(),
    origins: allowedOriginSet(Deno.env.get("ANALYTICS_ALLOWED_ORIGINS")),
    saltForDay: (day) => {
      const config = serviceConfig();
      if (!config) return Promise.reject(new Error("missing_env"));
      return salts.saltFor(day, (current) => rotateAnalyticsSalt(config, current));
    },
    lookupCountry: (ip, timeZone) => countryFromDefaultTable(ip, timeZone),
    record: (event) => {
      const config = serviceConfig();
      if (!config) return Promise.reject(new Error("missing_env"));
      return recordAnalyticsEvent(config, event);
    },
  }),
);
