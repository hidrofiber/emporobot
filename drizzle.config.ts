import { defineConfig } from "drizzle-kit";

/**
 * Nur Schema und Migrationen. Keine Verbindung: `db:generate` liest diese
 * Datei und schreibt SQL, es wird nichts angewählt.
 * Nutzerabfragen gehören später in supabase-js. Eine direkte Drizzle-Verbindung
 * liefe als Tabellenbesitzer und würde RLS umgehen.
 */
export default defineConfig({
  dialect: "postgresql",
  schema: "./db/schema.ts",
  out: "./supabase/migrations",
  migrations: {
    prefix: "supabase",
  },
  strict: true,
  verbose: true,
});
