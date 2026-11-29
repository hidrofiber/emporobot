-- Zugriff für anon und authenticated.
-- Diese Datei legt im Schema auth nichts an. auth.users und auth.uid()
-- bringt Supabase mit; die PGlite-Tests legen sie in db/pglite-shim.sql an.
-- Der Tabellenbesitzer umgeht RLS. Deshalb kein FORCE ROW LEVEL SECURITY:
-- die Sicht profiles_public läuft als Besitzer und zeigt die öffentlichen Felder.
-- Nutzerabfragen später über supabase-js oder mit gesetzter Rolle.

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

alter table public.profiles
  add constraint profiles_id_fkey
  foreign key (id) references auth.users (id) on delete cascade;

comment on column public.listings.fee_bps is
  'In dieser Phase fest 0. Eine Gebühr kommt erst mit der späteren Abrechnung.';
comment on column public.listings.payment_mode is
  'In dieser Phase nur off_platform. Zahlung läuft nicht über die Plattform.';

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create trigger categories_set_updated_at
  before update on public.categories
  for each row execute function public.set_updated_at();

create trigger condition_levels_set_updated_at
  before update on public.condition_levels
  for each row execute function public.set_updated_at();

create trigger listings_set_updated_at
  before update on public.listings
  for each row execute function public.set_updated_at();

create trigger listing_media_set_updated_at
  before update on public.listing_media
  for each row execute function public.set_updated_at();

create trigger purchase_requests_set_updated_at
  before update on public.purchase_requests
  for each row execute function public.set_updated_at();

create trigger fx_rates_set_updated_at
  before update on public.fx_rates
  for each row execute function public.set_updated_at();

-- security definer, search_path leer, Namen voll qualifiziert.
-- Sonst liest die Funktion unter RLS die Profile-Policies erneut.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where public.profiles.id = auth.uid()
      and public.profiles.role::text = 'admin'
  );
$$;

-- Ohne JWT (Service-Rolle, Migration) oder als Admin darf die Rolle wechseln.
-- Ein angemeldeter Nutzer nicht, auch nicht auf dem eigenen Profil.
create or replace function public.protect_profile_role()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.role::text is distinct from 'user' then
      raise exception 'role cannot be chosen on insert';
    end if;
    return new;
  end if;

  if new.role is distinct from old.role then
    raise exception 'role is immutable for this user';
  end if;

  return new;
end;
$$;

create trigger profiles_protect_role
  before insert or update on public.profiles
  for each row execute function public.protect_profile_role();

-- inspection_status und hidden → published nur für Admin oder Service-Rolle.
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

  if not privileged
     and old.status::text = 'hidden'
     and new.status::text = 'published' then
    raise exception 'hidden listings cannot be republished by the seller';
  end if;

  return new;
end;
$$;

create trigger listings_protect_fields
  before insert or update on public.listings
  for each row execute function public.protect_listing_fields();

-- exif_stripped setzt die Pipeline, nicht der Verkäufer.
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

  if not privileged and new.exif_stripped is distinct from old.exif_stripped then
    raise exception 'exif_stripped cannot be changed by the seller';
  end if;

  return new;
end;
$$;

create trigger listing_media_protect_fields
  before insert or update on public.listing_media
  for each row execute function public.protect_listing_media_fields();

create view public.profiles_public
with (security_invoker = false) as
select
  id,
  display_name,
  seller_type,
  country,
  locale,
  display_currency,
  created_at
from public.profiles;

comment on view public.profiles_public is
  'Öffentliche Profilfelder. Nur SELECT. Die Rolle bleibt auf der Basistabelle.';

-- Erst alles entziehen, auch TRUNCATE, dann nur das Nötige wieder geben.
-- EXECUTE auf Funktionen liegt sonst über PUBLIC bei anon und authenticated.
revoke all on all tables in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;

alter default privileges in schema public
  revoke all on tables from anon, authenticated;
alter default privileges in schema public
  revoke all on functions from public, anon, authenticated;
alter default privileges in schema public
  revoke all on sequences from anon, authenticated;

grant usage on schema public to anon, authenticated;

grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.set_updated_at() to anon, authenticated;
grant execute on function public.protect_profile_role() to anon, authenticated;
grant execute on function public.protect_listing_fields() to anon, authenticated;
grant execute on function public.protect_listing_media_fields() to anon, authenticated;

grant select on public.categories to anon, authenticated;
grant select on public.condition_levels to anon, authenticated;
grant select on public.fx_rates to anon, authenticated;
grant select on public.profiles_public to anon, authenticated;

grant select on public.profiles to authenticated;
grant insert (
  id,
  display_name,
  seller_type,
  country,
  locale,
  display_currency
) on public.profiles to authenticated;
grant update (
  display_name,
  seller_type,
  country,
  locale,
  display_currency
) on public.profiles to authenticated;

grant select on public.listings to anon, authenticated;
grant insert, update, delete on public.listings to authenticated;

grant select on public.listing_media to anon, authenticated;
grant insert, update, delete on public.listing_media to authenticated;

grant select, insert, update, delete on public.purchase_requests to authenticated;

create policy categories_select_public
  on public.categories
  for select
  to anon, authenticated
  using (true);

create policy condition_levels_select_public
  on public.condition_levels
  for select
  to anon, authenticated
  using (true);

create policy fx_rates_select_public
  on public.fx_rates
  for select
  to anon, authenticated
  using (true);

create policy profiles_select_own
  on public.profiles
  for select
  to authenticated
  using (id = auth.uid() or public.is_admin());

create policy profiles_insert_own
  on public.profiles
  for insert
  to authenticated
  with check (id = auth.uid() and role::text = 'user');

create policy profiles_update_own
  on public.profiles
  for update
  to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

create policy listings_select
  on public.listings
  for select
  to anon, authenticated
  using (
    status::text = 'published'
    or seller_id = auth.uid()
    or public.is_admin()
  );

create policy listings_insert
  on public.listings
  for insert
  to authenticated
  with check (seller_id = auth.uid() or public.is_admin());

create policy listings_update
  on public.listings
  for update
  to authenticated
  using (seller_id = auth.uid() or public.is_admin())
  with check (seller_id = auth.uid() or public.is_admin());

create policy listings_delete
  on public.listings
  for delete
  to authenticated
  using (seller_id = auth.uid() or public.is_admin());

create policy listing_media_select
  on public.listing_media
  for select
  to anon, authenticated
  using (
    exists (
      select 1
      from public.listings
      where public.listings.id = listing_media.listing_id
        and (
          public.listings.status::text = 'published'
          or public.listings.seller_id = auth.uid()
          or public.is_admin()
        )
    )
  );

create policy listing_media_insert
  on public.listing_media
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.listings
      where public.listings.id = listing_media.listing_id
        and (public.listings.seller_id = auth.uid() or public.is_admin())
    )
  );

create policy listing_media_update
  on public.listing_media
  for update
  to authenticated
  using (
    exists (
      select 1
      from public.listings
      where public.listings.id = listing_media.listing_id
        and (public.listings.seller_id = auth.uid() or public.is_admin())
    )
  )
  with check (
    exists (
      select 1
      from public.listings
      where public.listings.id = listing_media.listing_id
        and (public.listings.seller_id = auth.uid() or public.is_admin())
    )
  );

create policy listing_media_delete
  on public.listing_media
  for delete
  to authenticated
  using (
    exists (
      select 1
      from public.listings
      where public.listings.id = listing_media.listing_id
        and (public.listings.seller_id = auth.uid() or public.is_admin())
    )
  );

create policy purchase_requests_select
  on public.purchase_requests
  for select
  to authenticated
  using (
    buyer_id = auth.uid()
    or public.is_admin()
    or exists (
      select 1
      from public.listings
      where public.listings.id = purchase_requests.listing_id
        and public.listings.seller_id = auth.uid()
    )
  );

create policy purchase_requests_insert
  on public.purchase_requests
  for insert
  to authenticated
  with check (
    status::text = 'pending'
    and buyer_id = auth.uid()
    and exists (
      select 1
      from public.listings
      where public.listings.id = purchase_requests.listing_id
        and public.listings.status::text = 'published'
        and public.listings.seller_id is distinct from auth.uid()
    )
  );

create policy purchase_requests_admin_all
  on public.purchase_requests
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());
