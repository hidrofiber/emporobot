-- Shim nur für die PGlite-Tests.
-- Supabase bringt auth.users, auth.uid() und die Rollen selbst mit.
-- auth.uid() liest dieselbe Einstellung wie die Plattform:
-- current_setting('request.jwt.claim.sub').
-- auth.jwt() liest current_setting('request.jwt.claims') als jsonb.

create schema if not exists auth;

create table if not exists auth.users (
  id uuid primary key
);

create or replace function auth.uid()
returns uuid
language sql
stable
as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
$$;

create or replace function auth.jwt()
returns jsonb
language sql
stable
as $$
  select case
    when coalesce(current_setting('request.jwt.claims', true), '') = '' then null::jsonb
    else current_setting('request.jwt.claims', true)::jsonb
  end;
$$;

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'create role anon nologin';
  end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'create role authenticated nologin';
  end if;
end
$$;

grant anon to current_user;
grant authenticated to current_user;
grant usage on schema auth to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;
grant execute on function auth.jwt() to anon, authenticated;
