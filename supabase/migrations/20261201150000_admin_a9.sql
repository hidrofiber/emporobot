-- A9: Fehler als behoben markieren oder wieder öffnen.
-- Bestehende Migrationen bleiben unverändert. Die Auflösung läuft nur über
-- admin_resolve_error(), prüft is_admin() (aal2) und schreibt in derselben
-- Transaktion admin_audit_log. Keine Person, keine Adresse, keine User-ID.

alter table public.error_log
  add column resolved_at timestamptz,
  add column resolved_by uuid,
  add column resolved_note text;

alter table public.error_log
  add constraint error_log_resolved_note_length
  check (resolved_note is null or char_length(resolved_note) <= 500);

alter table public.error_log
  add constraint error_log_resolved_by_fkey
  foreign key (resolved_by) references auth.users (id) on delete set null;

create index error_log_open_last_seen_idx
  on public.error_log (last_seen_at desc)
  where resolved_at is null;

comment on column public.error_log.resolved_at is
  'Zeitpunkt, zu dem ein Admin den Fehler als behoben markiert hat. Leer heißt offen.';
comment on column public.error_log.resolved_by is
  'Admin-Konto der Auflösung. Wird leer, wenn das Konto verschwindet. Die Zeile bleibt.';
comment on column public.error_log.resolved_note is
  'Optionaler Hinweis zur Auflösung, höchstens 500 Zeichen. Keine E-Mail, keine IP.';

-- resolved_at, resolved_by und resolved_note ändern sich nur, während die
-- Transaktion emporobot.allow_error_resolve auf on setzt. Das tut allein
-- admin_resolve_error(), und nur zusammen mit dem Audit-Eintrag.
-- Ausnahme: der Fremdschlüssel leert resolved_by, nachdem auth.users das
-- Konto gelöscht hat. Das ist ein verschachtelter Trigger und lässt jede
-- andere Spalte stehen.
create or replace function public.protect_error_resolution()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.resolved_at is null
       and new.resolved_by is null
       and new.resolved_note is null then
      return new;
    end if;
    if current_setting('emporobot.allow_error_resolve', true) is distinct from 'on' then
      raise exception 'error resolution requires admin_resolve_error'
        using errcode = '42501';
    end if;
    return new;
  end if;

  if tg_op <> 'UPDATE' then
    raise exception 'error resolution requires admin_resolve_error'
      using errcode = '42501';
  end if;

  if new.resolved_at is not distinct from old.resolved_at
     and new.resolved_by is not distinct from old.resolved_by
     and new.resolved_note is not distinct from old.resolved_note then
    return new;
  end if;

  if pg_trigger_depth() > 1
     and old.resolved_by is not null
     and new.resolved_by is null
     and new.resolved_at is not distinct from old.resolved_at
     and new.resolved_note is not distinct from old.resolved_note
     and new.id is not distinct from old.id
     and new.at is not distinct from old.at
     and new.last_seen_at is not distinct from old.last_seen_at
     and new.source is not distinct from old.source
     and new.level is not distinct from old.level
     and new.code is not distinct from old.code
     and new.message is not distinct from old.message
     and new.path is not distinct from old.path
     and new.release is not distinct from old.release
     and new.fingerprint is not distinct from old.fingerprint
     and new.count is not distinct from old.count then
    return new;
  end if;

  if current_setting('emporobot.allow_error_resolve', true) is distinct from 'on' then
    raise exception 'error resolution requires admin_resolve_error'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

create trigger error_log_resolution_guard
  before insert or update on public.error_log
  for each row execute function public.protect_error_resolution();

create or replace function public.admin_resolve_error(
  p_id uuid,
  p_resolved boolean,
  p_note text default null
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid;
  row public.error_log%rowtype;
  clean text;
  previous jsonb;
  next_state jsonb;
  audit_id uuid;
  action_name text;
begin
  if p_resolved is null then
    raise exception 'resolved required' using errcode = '42501';
  end if;

  actor := public.require_admin();

  clean := nullif(btrim(coalesce(p_note, '')), '');
  if clean is not null and char_length(clean) > 500 then
    raise exception 'note too long' using errcode = '22023';
  end if;

  select *
  into row
  from public.error_log
  where id = p_id
  for update;

  if not found then
    raise exception 'not found' using errcode = 'P0002';
  end if;

  previous := jsonb_build_object(
    'resolved', row.resolved_at is not null,
    'note', row.resolved_note,
    'level', row.level,
    'source', row.source,
    'path', row.path,
    'fingerprint', row.fingerprint,
    'count', row.count
  );

  perform set_config('emporobot.allow_error_resolve', 'on', true);

  if p_resolved then
    update public.error_log
    set resolved_at = now(),
        resolved_by = actor,
        resolved_note = clean
    where id = p_id;
    action_name := 'error.resolve';
  else
    update public.error_log
    set resolved_at = null,
        resolved_by = null,
        resolved_note = null
    where id = p_id;
    action_name := 'error.reopen';
  end if;

  perform set_config('emporobot.allow_error_resolve', 'off', true);

  next_state := jsonb_build_object(
    'resolved', p_resolved,
    'note', case when p_resolved then clean else null end,
    'level', row.level,
    'source', row.source,
    'path', row.path,
    'fingerprint', row.fingerprint,
    'count', row.count
  );

  audit_id := public.record_admin_audit(
    actor,
    'aal2',
    action_name,
    'error_log',
    p_id::text,
    previous,
    next_state,
    clean
  );
  return audit_id;
end;
$$;

comment on function public.protect_error_resolution() is
  'Hält resolved_at, resolved_by und resolved_note an admin_resolve_error(). Zähler und Meldung bleiben für die Service-Rolle änderbar.';
comment on function public.admin_resolve_error(uuid, boolean, text) is
  'Markiert einen Fehler als behoben oder öffnet ihn wieder. Nur is_admin() bei aal2. Schreibt admin_audit_log in derselben Transaktion.';

revoke all on function public.protect_error_resolution() from public, anon, authenticated;
revoke all on function public.admin_resolve_error(uuid, boolean, text) from public, anon, authenticated;

grant execute on function public.admin_resolve_error(uuid, boolean, text) to authenticated;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    execute 'grant execute on function public.admin_resolve_error(uuid, boolean, text) to service_role';
  end if;
end
$$;
