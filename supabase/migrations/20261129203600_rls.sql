-- Zugriff für anon und authenticated.
-- Der Tabellenbesitzer (lokal postgres, auf Supabase zusätzlich service_role)
-- umgeht RLS. Deshalb keine FORCE ROW LEVEL SECURITY: die Sicht profiles_public
-- läuft als Besitzer und muss die öffentlichen Felder aller Profile lesen.
-- Nutzerabfragen später über supabase-js oder mit gesetzter Rolle, nicht über
-- eine direkte Drizzle-Verbindung.

create schema if not exists auth;

create table if not exists auth.users (
  id uuid primary key
);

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

do $$
begin
  if not exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'auth'
      and p.proname = 'uid'
      and pg_get_function_identity_arguments(p.oid) = ''
  ) then
    execute $fn$
      create function auth.uid()
      returns uuid
      language sql
      stable
      as $body$
        select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
      $body$
    $fn$;
  end if;
end
$$;

grant usage on schema auth to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;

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

-- security definer, damit die Funktion die Profile-Policies nicht erneut
-- auswertet (sonst Endlosschleife) und ein Admin auch fremde Zeilen erkennt.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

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
  'Öffentliche Profilfelder. Die Rolle bleibt auf der Basistabelle und ist nur für das eigene Profil lesbar.';

revoke all on table public.profiles_public from public;

grant usage on schema public to anon, authenticated;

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
  with check (id = auth.uid() and role = 'user');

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
    status = 'published'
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
      where listings.id = listing_media.listing_id
        and (
          listings.status = 'published'
          or listings.seller_id = auth.uid()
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
      where listings.id = listing_media.listing_id
        and (listings.seller_id = auth.uid() or public.is_admin())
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
      where listings.id = listing_media.listing_id
        and (listings.seller_id = auth.uid() or public.is_admin())
    )
  )
  with check (
    exists (
      select 1
      from public.listings
      where listings.id = listing_media.listing_id
        and (listings.seller_id = auth.uid() or public.is_admin())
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
      where listings.id = listing_media.listing_id
        and (listings.seller_id = auth.uid() or public.is_admin())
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
      where listings.id = purchase_requests.listing_id
        and listings.seller_id = auth.uid()
    )
  );

create policy purchase_requests_insert
  on public.purchase_requests
  for insert
  to authenticated
  with check (
    (buyer_id is null or buyer_id = auth.uid())
    and exists (
      select 1
      from public.listings
      where listings.id = purchase_requests.listing_id
        and listings.status = 'published'
    )
  );

create policy purchase_requests_admin_all
  on public.purchase_requests
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());
