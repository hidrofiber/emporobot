CREATE TABLE "admin_audit_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	"actor_id" uuid,
	"actor_aal" text NOT NULL,
	"action" text NOT NULL,
	"target_table" text NOT NULL,
	"target_id" text,
	"before" jsonb,
	"after" jsonb,
	"reason" text,
	CONSTRAINT "admin_audit_log_actor_aal_known" CHECK ("admin_audit_log"."actor_aal" in ('aal1', 'aal2', 'service')),
	CONSTRAINT "admin_audit_log_action_not_empty" CHECK (char_length(btrim("admin_audit_log"."action")) > 0),
	CONSTRAINT "admin_audit_log_target_table_not_empty" CHECK (char_length(btrim("admin_audit_log"."target_table")) > 0)
);
--> statement-breakpoint
ALTER TABLE "admin_audit_log" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "error_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"source" text NOT NULL,
	"level" text NOT NULL,
	"code" text,
	"message" text NOT NULL,
	"path" text,
	"release" text,
	"fingerprint" text NOT NULL,
	"count" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "error_log_source_known" CHECK ("error_log"."source" in ('web', 'edge', 'db')),
	CONSTRAINT "error_log_level_known" CHECK ("error_log"."level" in ('warn', 'error', 'fatal')),
	CONSTRAINT "error_log_message_length" CHECK (char_length("error_log"."message") <= 500),
	CONSTRAINT "error_log_count_positive" CHECK ("error_log"."count" >= 1)
);
--> statement-breakpoint
ALTER TABLE "error_log" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE INDEX "admin_audit_log_at_idx" ON "admin_audit_log" USING btree ("at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "admin_audit_log_actor_id_idx" ON "admin_audit_log" USING btree ("actor_id");--> statement-breakpoint
CREATE INDEX "admin_audit_log_target_table_idx" ON "admin_audit_log" USING btree ("target_table");--> statement-breakpoint
CREATE INDEX "error_log_last_seen_at_idx" ON "error_log" USING btree ("last_seen_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "error_log_fingerprint_idx" ON "error_log" USING btree ("fingerprint");--> statement-breakpoint
CREATE INDEX "error_log_at_idx" ON "error_log" USING btree ("at");--> statement-breakpoint
-- actor_id hängt an auth.users. Die Tabelle legt Supabase an, nicht diese Migration.
-- Verschwindet das Konto, bleibt die Zeile und actor_id wird leer.
alter table public.admin_audit_log
  add constraint admin_audit_log_actor_id_fkey
  foreign key (actor_id) references auth.users (id) on delete set null;
--> statement-breakpoint
comment on table public.admin_audit_log is
  'Append-only Protokoll privilegierter Aktionen. Clients lesen es nur mit is_admin(). Schreiben über record_admin_audit(), Löschen über purge_admin_audit_log().';
comment on table public.error_log is
  'Technische Fehler ohne IP und ohne E-Mail. Clients lesen nur mit is_admin(). Schreiben die Service-Rolle, Löschen über purge_error_log().';
--> statement-breakpoint
-- UPDATE ist verboten. Einzige Ausnahme: der Fremdschlüssel leert actor_id,
-- nachdem auth.users das Konto gelöscht hat. Das ist ein verschachtelter
-- Trigger (pg_trigger_depth() > 1) und ändert keine andere Spalte.
-- DELETE ist verboten, außer die Transaktion setzt
-- emporobot.allow_audit_purge und die Zeile ist älter als 3 Jahre.
-- TRUNCATE ist immer verboten.
create or replace function public.protect_admin_audit_log()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    if pg_trigger_depth() > 1
       and old.actor_id is not null
       and new.actor_id is null
       and new.id is not distinct from old.id
       and new.at is not distinct from old.at
       and new.actor_aal is not distinct from old.actor_aal
       and new.action is not distinct from old.action
       and new.target_table is not distinct from old.target_table
       and new.target_id is not distinct from old.target_id
       and new."before" is not distinct from old."before"
       and new."after" is not distinct from old."after"
       and new.reason is not distinct from old.reason
    then
      return new;
    end if;
    raise exception 'admin_audit_log is append-only'
      using errcode = '42501';
  end if;

  if tg_op = 'DELETE' then
    if current_setting('emporobot.allow_audit_purge', true) is distinct from 'on'
       or old.at >= now() - interval '3 years' then
      raise exception 'admin_audit_log rows cannot be deleted'
        using errcode = '42501';
    end if;
    return old;
  end if;

  raise exception 'admin_audit_log is append-only'
    using errcode = '42501';
end;
$$;
--> statement-breakpoint
create trigger admin_audit_log_immutable
  before update or delete on public.admin_audit_log
  for each row execute function public.protect_admin_audit_log();
--> statement-breakpoint
create trigger admin_audit_log_no_truncate
  before truncate on public.admin_audit_log
  for each statement execute function public.protect_admin_audit_log();
--> statement-breakpoint
create or replace function public.record_admin_audit(
  p_actor_id uuid,
  p_actor_aal text,
  p_action text,
  p_target_table text,
  p_target_id text default null,
  p_before jsonb default null,
  p_after jsonb default null,
  p_reason text default null
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_id uuid;
begin
  insert into public.admin_audit_log (
    actor_id,
    actor_aal,
    action,
    target_table,
    target_id,
    "before",
    "after",
    reason
  ) values (
    p_actor_id,
    p_actor_aal,
    p_action,
    p_target_table,
    p_target_id,
    p_before,
    p_after,
    p_reason
  )
  returning id into new_id;
  return new_id;
end;
$$;
--> statement-breakpoint
create or replace function public.purge_admin_audit_log()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  removed integer;
begin
  perform set_config('emporobot.allow_audit_purge', 'on', true);
  delete from public.admin_audit_log
  where at < now() - interval '3 years';
  get diagnostics removed = row_count;
  perform set_config('emporobot.allow_audit_purge', 'off', true);
  return removed;
end;
$$;
--> statement-breakpoint
create or replace function public.purge_error_log()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  removed integer;
begin
  delete from public.error_log
  where last_seen_at < now() - interval '30 days';
  get diagnostics removed = row_count;
  return removed;
end;
$$;
--> statement-breakpoint
comment on function public.protect_admin_audit_log() is
  'Hält admin_audit_log append-only. UPDATE nur für das Leeren von actor_id durch den Fremdschlüssel. DELETE nur mit emporobot.allow_audit_purge und Alter über 3 Jahre.';
comment on function public.record_admin_audit(uuid, text, text, text, text, jsonb, jsonb, text) is
  'Schreibt eine Zeile in admin_audit_log. Nur Service-Rolle und Tabellenbesitzer.';
comment on function public.purge_admin_audit_log() is
  'Löscht admin_audit_log-Zeilen mit at älter als 3 Jahre und gibt die Anzahl zurück.';
comment on function public.purge_error_log() is
  'Löscht error_log-Zeilen mit last_seen_at älter als 30 Tage und gibt die Anzahl zurück.';
--> statement-breakpoint
revoke all on table public.admin_audit_log from public, anon, authenticated;
revoke all on table public.error_log from public, anon, authenticated;
revoke all on function public.protect_admin_audit_log() from public, anon, authenticated;
revoke all on function public.record_admin_audit(uuid, text, text, text, text, jsonb, jsonb, text) from public, anon, authenticated;
revoke all on function public.purge_admin_audit_log() from public, anon, authenticated;
revoke all on function public.purge_error_log() from public, anon, authenticated;
--> statement-breakpoint
grant select on table public.admin_audit_log to authenticated;
grant select on table public.error_log to authenticated;
--> statement-breakpoint
-- service_role gibt es auf Supabase, auf nacktem Postgres nicht.
-- Audit: lesen, aber nicht selbst einfügen (dafür record_admin_audit).
-- UPDATE und DELETE bleiben als Recht stehen; der Trigger blockiert sie.
-- Fehler-Log: lesen, einfügen, ändern. Löschen nur über purge_error_log().
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    execute 'revoke all on table public.admin_audit_log from service_role';
    execute 'grant select, update, delete on table public.admin_audit_log to service_role';
    execute 'revoke all on table public.error_log from service_role';
    execute 'grant select, insert, update on table public.error_log to service_role';
    execute 'grant execute on function public.protect_admin_audit_log() to service_role';
    execute 'grant execute on function public.record_admin_audit(uuid, text, text, text, text, jsonb, jsonb, text) to service_role';
    execute 'grant execute on function public.purge_admin_audit_log() to service_role';
    execute 'grant execute on function public.purge_error_log() to service_role';
  end if;
end
$$;
--> statement-breakpoint
create policy admin_audit_log_select
  on public.admin_audit_log
  for select
  to authenticated
  using (public.is_admin());
--> statement-breakpoint
create policy error_log_select
  on public.error_log
  for select
  to authenticated
  using (public.is_admin());