ALTER TABLE "waitlist" ADD COLUMN "status" text DEFAULT 'pending' NOT NULL;--> statement-breakpoint
ALTER TABLE "waitlist" ADD COLUMN "consent_version" text;--> statement-breakpoint
ALTER TABLE "waitlist" ADD COLUMN "consent_text_sha256" text;--> statement-breakpoint
ALTER TABLE "waitlist" ADD COLUMN "consent_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "waitlist" ADD COLUMN "confirm_token_hash" text;--> statement-breakpoint
ALTER TABLE "waitlist" ADD COLUMN "confirm_token_expires_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "waitlist" ADD COLUMN "confirm_sent_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "waitlist" ADD COLUMN "confirmed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "waitlist" ADD COLUMN "unsubscribe_token_hash" text;--> statement-breakpoint
ALTER TABLE "waitlist" ADD COLUMN "unsubscribed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "waitlist" ADD COLUMN "source" text;--> statement-breakpoint
CREATE INDEX "waitlist_confirm_token_hash_idx" ON "waitlist" USING btree ("confirm_token_hash");--> statement-breakpoint
CREATE INDEX "waitlist_unsubscribe_token_hash_idx" ON "waitlist" USING btree ("unsubscribe_token_hash");--> statement-breakpoint
CREATE INDEX "waitlist_status_idx" ON "waitlist" USING btree ("status");--> statement-breakpoint
ALTER TABLE "waitlist" ADD CONSTRAINT "waitlist_status_known" CHECK ("waitlist"."status" in ('pending', 'confirmed', 'unsubscribed'));--> statement-breakpoint
ALTER TABLE "waitlist" ADD CONSTRAINT "waitlist_confirm_token_hash_hex" CHECK ("waitlist"."confirm_token_hash" is null or "waitlist"."confirm_token_hash" ~ '^[0-9a-f]{64}$');--> statement-breakpoint
ALTER TABLE "waitlist" ADD CONSTRAINT "waitlist_unsubscribe_token_hash_hex" CHECK ("waitlist"."unsubscribe_token_hash" is null or "waitlist"."unsubscribe_token_hash" ~ '^[0-9a-f]{64}$');--> statement-breakpoint
ALTER TABLE "waitlist" ADD CONSTRAINT "waitlist_consent_text_sha256_hex" CHECK ("waitlist"."consent_text_sha256" is null or "waitlist"."consent_text_sha256" ~ '^[0-9a-f]{64}$');
--> statement-breakpoint
-- Direkter Client-INSERT entfällt. Schreiben nur die Service-Rolle.
-- Lesen und Löschen nur authenticated mit is_admin() (aal2).
drop policy if exists waitlist_insert on public.waitlist;
--> statement-breakpoint
revoke all on table public.waitlist from public, anon, authenticated;
revoke insert on table public.waitlist from anon, authenticated;
revoke insert (email, locale) on table public.waitlist from anon, authenticated;
--> statement-breakpoint
grant select, delete on table public.waitlist to authenticated;
--> statement-breakpoint
create policy waitlist_select
  on public.waitlist
  for select
  to authenticated
  using (public.is_admin());
--> statement-breakpoint
create policy waitlist_delete
  on public.waitlist
  for delete
  to authenticated
  using (public.is_admin());
--> statement-breakpoint
-- Unbestätigte DOI-Einträge und Altdaten ohne Einwilligung nach 7 Tagen.
-- Altdaten (consent_at null) werden nie angeschrieben; hier nur gelöscht.
create or replace function public.purge_waitlist_unconfirmed()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  removed integer;
begin
  delete from public.waitlist
  where public.waitlist.status = 'pending'
    and coalesce(public.waitlist.consent_at, public.waitlist.created_at) < now() - interval '7 days';
  get diagnostics removed = row_count;
  return removed;
end;
$$;
--> statement-breakpoint
comment on function public.purge_waitlist_unconfirmed() is
  'Löscht pending-Zeilen, deren coalesce(consent_at, created_at) älter als 7 Tage ist. Bestätigte Einträge bleiben. Altdaten ohne Einwilligung werden nicht angeschrieben.';
--> statement-breakpoint
revoke all on function public.purge_waitlist_unconfirmed() from public, anon, authenticated;
--> statement-breakpoint
-- service_role gibt es auf Supabase, auf nacktem Postgres nicht.
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    execute 'grant select, insert, update, delete on table public.waitlist to service_role';
    execute 'grant execute on function public.purge_waitlist_unconfirmed() to service_role';
  end if;
end
$$;