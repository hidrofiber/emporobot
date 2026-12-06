import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { expect, test } from "vitest";
import { repoPath } from "./test-db";

async function sourceFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map(async (entry) => {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) return sourceFiles(full);
      if (/\.(ts|tsx)$/.test(entry.name)) return [full];
      return [];
    }),
  );
  return nested.flat();
}

test("the static app does not import database code", async () => {
  const files = await sourceFiles(repoPath("src"));
  const forbidden = /drizzle-orm|@electric-sql\/pglite|supabase\/migrations|db\/schema|db\/test-db/;
  const hits: string[] = [];
  for (const file of files) {
    const text = await readFile(file, "utf8");
    if (forbidden.test(text)) hits.push(path.relative(repoPath(), file));
  }
  expect(hits).toEqual([]);
});

test("migrations do not create or grant inside schema auth", async () => {
  const names = (await readdir(repoPath("supabase/migrations"))).filter((name) => name.endsWith(".sql"));
  const forbidden = [
    /create\s+schema\s+(if\s+not\s+exists\s+)?auth\b/i,
    /create\s+table\s+(if\s+not\s+exists\s+)?auth\.users\b/i,
    /create\s+(or\s+replace\s+)?function\s+auth\./i,
    /grant\s+[\s\S]*?\bon\s+schema\s+auth\b/i,
    /grant\s+execute\s+on\s+function\s+auth\.uid\s*\(/i,
  ];
  for (const name of names) {
    const text = await readFile(repoPath("supabase/migrations", name), "utf8");
    for (const pattern of forbidden) {
      expect(text, name).not.toMatch(pattern);
    }
  }
});

test("migration filenames are supabase timestamps", async () => {
  const names = (await readdir(repoPath("supabase/migrations")))
    .filter((name) => name.endsWith(".sql"))
    .sort();
  expect(names).toEqual([
    "20261129203531_marketplace_schema.sql",
    "20261129203600_rls.sql",
    "20261129203700_seed_reference.sql",
    "20261129205442_listings_status_created_at.sql",
    "20261129211000_rls_followup.sql",
    "20261129211854_fx_rates_source_example.sql",
    "20261129213343_listing_status_paused.sql",
    "20261129215700_drop_forgeable_service_role_claim.sql",
    "20261129215730_fixed_category_ids.sql",
    "20261130164542_waitlist.sql",
    "20261130212238_admin_roles.sql",
    "20261130215153_admin_audit_error.sql",
    "20261130221232_admin_analytics.sql",
    "20261130230930_waitlist_doi.sql",
    "20261201120000_admin_a8.sql",
    "20261201150000_admin_a9.sql",
    "20261201180000_auth_profiles_trigger.sql",
    "20261202100000_m2_pending_review_status.sql",
    "20261202100100_m2_account_listings.sql",
    "20261203100000_m3_public_catalog.sql",
    "20261204100000_m4_purchase_request_status_values.sql",
    "20261204100100_m4_m5_enquiries_and_dsa.sql",
    "20261205100000_admin_analytics_v2.sql",
    "20261205230000_plus_vat_dealers_only.sql",
    "20261205230100_google_profile_after_age.sql",
    "20261206000000_profile_consent_gate.sql",
    "20261206010000_dsa_trader_safety.sql",
  ]);
  for (const name of names) {
    expect(name).toMatch(/^\d{14}_[a-z0-9_]+\.sql$/);
  }
});

test("local supabase config names the project and carries no credentials", async () => {
  const text = await readFile(repoPath("supabase/config.toml"), "utf8");
  expect(text).toMatch(/project_id\s*=\s*"emporobot"/);
  expect(text.toLowerCase()).not.toMatch(
    /jwt_secret|password|service_role|api_key|sb_secret|database_url|secret\s*=/,
  );
});
