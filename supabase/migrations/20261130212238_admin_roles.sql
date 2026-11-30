CREATE TABLE "app_roles" (
	"role" text PRIMARY KEY NOT NULL,
	"description" text NOT NULL,
	CONSTRAINT "app_roles_known" CHECK ("app_roles"."role" in ('owner', 'admin', 'moderator', 'support', 'analyst', 'merchant_ops'))
);
--> statement-breakpoint
ALTER TABLE "app_roles" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "user_roles" (
	"user_id" uuid NOT NULL,
	"role" text NOT NULL,
	"granted_by" uuid,
	"granted_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_roles_user_id_role_pk" PRIMARY KEY("user_id","role")
);
--> statement-breakpoint
ALTER TABLE "user_roles" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_role_app_roles_role_fk" FOREIGN KEY ("role") REFERENCES "public"."app_roles"("role") ON DELETE restrict ON UPDATE cascade;
--> statement-breakpoint
-- user_id hängt an auth.users. Die Tabelle legt Supabase an, nicht diese Migration.
alter table public.user_roles
  add constraint user_roles_user_id_fkey
  foreign key (user_id) references auth.users (id) on delete cascade;
--> statement-breakpoint
alter table public.user_roles
  add constraint user_roles_granted_by_fkey
  foreign key (granted_by) references auth.users (id) on delete set null;
--> statement-breakpoint
-- Nur der Katalog. Keine Person, keine User-ID.
-- Owner einmalig im SQL-Editor des Dashboards setzen (Rolle postgres, umgeht RLS):
--   insert into public.user_roles (user_id, role)
--   select id, 'owner'
--   from auth.users
--   where email = '<e-mail-des-owners>';
-- Danach ist is_admin() erst wahr, wenn die Sitzung aal2 hat. Siehe docs/admin-roles.md.
insert into public.app_roles (role, description)
values
  ('owner', 'Inhaber. Mit Sitzung aal2 administrativ.'),
  ('admin', 'Administration. Mit Sitzung aal2 administrativ.'),
  ('moderator', 'Moderation. Im Katalog, in diesem Schritt ohne Sonderrechte.'),
  ('support', 'Support. Im Katalog, in diesem Schritt ohne Sonderrechte.'),
  ('analyst', 'Auswertung. Im Katalog, in diesem Schritt ohne Sonderrechte.'),
  ('merchant_ops', 'Händlerbetrieb. Im Katalog, in diesem Schritt ohne Sonderrechte.');
--> statement-breakpoint
comment on table public.app_roles is
  'Rollenkatalog. Zuordnungen stehen in user_roles.';
comment on table public.user_roles is
  'Rollen einer Person. Clients dürfen nur lesen. Schreiben nur die Service-Rolle.';
--> statement-breakpoint
-- security definer und leerer search_path: liest user_roles am RLS vorbei.
-- Alle Katalogrollen sind Team-Rollen. has_role gilt nur bei aal2, damit
-- spätere Policies nie ohne 2FA greifen. Vor dem 2FA-Schritt liest die Person
-- die eigene Zeile in user_roles (Policy user_id = auth.uid() or is_admin()).
create or replace function public.has_role(requested_role text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    auth.jwt()->>'aal' = 'aal2'
    and exists (
      select 1
      from public.user_roles
      where public.user_roles.user_id = auth.uid()
        and public.user_roles.role = requested_role
    ),
    false
  );
$$;
--> statement-breakpoint
-- Signatur bleibt is_admin() returns boolean, damit bestehende Policies und
-- protect_*-Trigger weiter darauf zeigen. Strenger, gewollt: owner oder admin
-- in user_roles, oder übergangsweise profiles.role = admin, und nur bei aal2.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    auth.jwt()->>'aal' = 'aal2'
    and (
      public.has_role('owner')
      or public.has_role('admin')
      or exists (
        select 1
        from public.profiles
        where public.profiles.id = auth.uid()
          and public.profiles.role::text = 'admin'
      )
    ),
    false
  );
$$;
--> statement-breakpoint
comment on function public.has_role(text) is
  'Wahr nur bei aal2, wenn auth.uid() die Rolle in user_roles hat. Vor 2FA die eigene Zeile in user_roles lesen.';
comment on function public.is_admin() is
  'Wahr nur bei aal2 und Rolle owner oder admin, oder übergangsweise profiles.role = admin.';
--> statement-breakpoint
revoke all on table public.app_roles from public, anon, authenticated;
revoke all on table public.user_roles from public, anon, authenticated;
revoke all on function public.has_role(text) from public;
revoke all on function public.is_admin() from public;
--> statement-breakpoint
grant select on table public.app_roles to authenticated;
grant select on table public.user_roles to authenticated;
grant execute on function public.has_role(text) to anon, authenticated;
grant execute on function public.is_admin() to anon, authenticated;
--> statement-breakpoint
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    execute 'grant all privileges on table public.app_roles, public.user_roles to service_role';
    execute 'grant execute on function public.is_admin(), public.has_role(text) to service_role';
  end if;
end
$$;
--> statement-breakpoint
create policy app_roles_select
  on public.app_roles
  for select
  to authenticated
  using (true);
--> statement-breakpoint
create policy user_roles_select
  on public.user_roles
  for select
  to authenticated
  using (user_id = auth.uid() or public.is_admin());
