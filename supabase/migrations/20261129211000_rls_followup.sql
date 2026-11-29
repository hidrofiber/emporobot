-- Folge zu 20261129203600_rls.sql. Bestehende Dateien bleiben unverändert.
-- Ersetzt nur Funktionskörper und ergänzt Privilegien.

create or replace function public.protect_listing_fields()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  privileged boolean;
begin
  privileged := auth.uid() is null or public.is_admin();

  if tg_op = 'INSERT' then
    if new.inspection_status::text is distinct from 'none' and not privileged then
      raise exception 'inspection_status cannot be set by the seller';
    end if;
    return new;
  end if;

  if not privileged and new.inspection_status is distinct from old.inspection_status then
    raise exception 'inspection_status cannot be changed by the seller';
  end if;

  -- Jeder Weg aus 'hidden' bleibt Admin und Service-Rolle vorbehalten,
  -- auch hidden → draft → published oder hidden → sold.
  if not privileged
     and old.status::text = 'hidden'
     and new.status::text is distinct from 'hidden' then
    raise exception 'hidden listings cannot be moved by the seller';
  end if;

  return new;
end;
$$;

create or replace function public.protect_listing_media_fields()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  privileged boolean;
begin
  privileged := auth.uid() is null or public.is_admin();

  if tg_op = 'INSERT' then
    if new.exif_stripped and not privileged then
      raise exception 'exif_stripped cannot be set by the seller';
    end if;
    return new;
  end if;

  -- Neue Datei gilt als nicht bereinigt, außer Admin oder Service-Rolle
  -- setzen das Kennzeichen in derselben Änderung.
  if new.storage_path is distinct from old.storage_path and not privileged then
    new.exif_stripped := false;
  elsif not privileged and new.exif_stripped is distinct from old.exif_stripped then
    raise exception 'exif_stripped cannot be changed by the seller';
  end if;

  return new;
end;
$$;

-- EXECUTE für PUBLIC entziehen. Ein Revoke nur IN SCHEMA public ändert auf
-- Postgres 19 die eingebaute Vorgabe nicht; die globale Vorgabe schon.
-- Gilt für die aktuelle Rolle und, soweit erlaubt, für postgres und emporobot_migrator.
alter default privileges
  revoke execute on functions from public;

do $$
declare
  target text;
begin
  foreach target in array array['postgres', 'emporobot_migrator']
  loop
    if exists (select 1 from pg_roles where rolname = target)
       and (
         current_user = target
         or pg_has_role(current_user, target, 'member')
         or coalesce((select rolsuper from pg_roles where rolname = current_user), false)
       ) then
      execute format(
        'alter default privileges for role %I revoke execute on functions from public',
        target
      );
    end if;
  end loop;
end
$$;

-- service_role explizit, nicht über übrig gebliebene Supabase-Defaults.
-- Die Rolle gibt es auf Supabase, auf nacktem Postgres nicht: dann überspringen.
-- Der Grant kommt nach dem Revoke, sonst bleibt EXECUTE für PUBLIC an neuen Funktionen.
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    execute 'grant usage on schema public to service_role';
    execute 'grant all privileges on all tables in schema public to service_role';
    execute 'grant all privileges on all sequences in schema public to service_role';
    execute 'grant all privileges on all functions in schema public to service_role';
    execute 'alter default privileges in schema public grant all privileges on tables to service_role';
    execute 'alter default privileges in schema public grant all privileges on sequences to service_role';
    execute 'alter default privileges in schema public grant all privileges on functions to service_role';
  end if;
end
$$;
