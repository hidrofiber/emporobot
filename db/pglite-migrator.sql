-- Test-Bootstrap, keine Supabase-Migration.
-- emporobot_migrator ist kein Superuser und besitzt public.
-- CREATE im Schema auth bleibt verboten, damit ein create table auth.users
-- in der Migration mit "permission denied for schema auth" scheitert.
-- USAGE, EXECUTE, REFERENCES und TRIGGER entsprechen dem, was die
-- Supabase-Rolle postgres für auth.uid(), den Fremdschlüssel und einen
-- Trigger auf auth.users braucht. CREATE im Schema auth bleibt verboten.

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'emporobot_migrator') then
    create role emporobot_migrator nosuperuser nocreatedb nocreaterole noinherit;
  end if;
end
$$;

grant emporobot_migrator to current_user;

alter schema public owner to emporobot_migrator;

revoke all on schema auth from emporobot_migrator;
grant usage on schema auth to emporobot_migrator;
grant references, trigger on table auth.users to emporobot_migrator;
grant execute on function auth.uid() to emporobot_migrator;
grant execute on function auth.jwt() to emporobot_migrator;

-- Supabase legt service_role an. Hier nur für den Grant-Test, ohne Superuser.
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'service_role') then
    create role service_role nologin nosuperuser nocreatedb nocreaterole noinherit bypassrls;
  end if;
end
$$;

-- storage existiert in Supabase. Im Test legt der Shim ein Minimum an,
-- damit die Bucket-Migration idempotent läuft und Policies prüfbar sind.
create schema if not exists storage;
grant usage on schema storage to emporobot_migrator, anon, authenticated, service_role;

create table if not exists storage.buckets (
  id text primary key,
  name text not null,
  public boolean not null default false,
  file_size_limit bigint,
  allowed_mime_types text[]
);

create table if not exists storage.objects (
  id uuid primary key default gen_random_uuid(),
  bucket_id text,
  name text,
  owner uuid
);

alter table storage.buckets owner to emporobot_migrator;
alter table storage.objects owner to emporobot_migrator;
alter table storage.objects enable row level security;

create or replace function storage.foldername(name text)
returns text[]
language sql
immutable
as $$
  select string_to_array(name, '/');
$$;

alter function storage.foldername(text) owner to emporobot_migrator;
grant execute on function storage.foldername(text) to emporobot_migrator, anon, authenticated, service_role;
