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
