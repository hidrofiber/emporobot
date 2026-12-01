-- M3. Öffentlicher Katalog und Händlerkennzeichnung.
-- Additiv. Bereits gemergte Migrationen bleiben unverändert.
-- anon und authenticated lesen fremde Profile nur über die eng gefasste
-- Funktion, und nur wenn das Konto mindestens ein published-Inserat hat
-- und nicht gesperrt oder eingeschränkt ist.

alter table public.profiles
  add column if not exists city text;

alter table public.profiles drop constraint if exists profiles_city_length;
alter table public.profiles
  add constraint profiles_city_length
  check (city is null or char_length(btrim(city)) between 1 and 80);

comment on column public.profiles.city is
  'Optionaler öffentlicher Ort. Keine Straße und keine private Adresse.';

alter table public.listings
  add column if not exists price_on_request boolean not null default false;

alter table public.listings
  add column if not exists negotiable boolean not null default false;

comment on column public.listings.price_on_request is
  'Preis wird nicht als Betrag gezeigt. Der Verkäufer nennt ihn auf Anfrage.';
comment on column public.listings.negotiable is
  'Der genannte Preis ist verhandelbar.';

-- true nur für Konten mit published-Inserat, die nicht restricted/suspended sind.
-- Eine fehlende account_states-Zeile gilt als active.
create or replace function public.seller_is_publicly_listed(seller uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles as profile
    where profile.id = seller
      and exists (
        select 1
        from public.listings as listing
        where listing.seller_id = profile.id
          and listing.status::text = 'published'
      )
      and not exists (
        select 1
        from public.account_states as account
        where account.user_id = profile.id
          and account.status in ('restricted', 'suspended')
      )
  );
$$;

comment on function public.seller_is_publicly_listed(uuid) is
  'Ob ein Konto im öffentlichen Katalog genannt werden darf. Keine Profildaten.';

-- Nur die öffentlichen Spalten. company_name und vat_id sind bei Privat null.
-- city bleibt null, solange kein öffentlicher Ort hinterlegt ist.
create or replace function public.get_public_seller_profiles(seller_ids uuid[])
returns table (
  user_id uuid,
  display_name text,
  account_type text,
  company_name text,
  vat_id text,
  country_code text,
  city text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    profile.id,
    profile.display_name,
    case when profile.seller_type = 'haendler' then 'dealer' else 'private' end,
    case when profile.seller_type = 'haendler' then profile.company_name else null end,
    case when profile.seller_type = 'haendler' then profile.vat_id else null end,
    profile.country,
    profile.city
  from public.profiles as profile
  where seller_ids is not null
    and cardinality(seller_ids) between 1 and 500
    and profile.id = any (seller_ids)
    and public.seller_is_publicly_listed(profile.id);
$$;

comment on function public.get_public_seller_profiles(uuid[]) is
  'Öffentliche Verkäuferdaten für Katalogleser. Keine E-Mail, kein Telefon, keine Straße, keine Rolle, kein Kontostatus.';

revoke all on function public.seller_is_publicly_listed(uuid) from public, anon, authenticated;
revoke all on function public.get_public_seller_profiles(uuid[]) from public, anon, authenticated;
grant execute on function public.seller_is_publicly_listed(uuid) to anon, authenticated;
grant execute on function public.get_public_seller_profiles(uuid[]) to anon, authenticated;

-- Die bestehende Sicht bleibt select-only, nennt aber niemanden ohne veröffentlichtes Inserat.
create or replace view public.profiles_public
with (security_invoker = false, security_barrier = true) as
select
  id,
  display_name,
  seller_type,
  country,
  locale,
  display_currency,
  created_at
from public.profiles as profile
where public.seller_is_publicly_listed(profile.id);

comment on view public.profiles_public is
  'Öffentliche Profilfelder nur für Konten mit published-Inserat und aktivem Konto. Rolle, E-Mail und Firma bleiben außen.';

-- Fremde Inserate und Bilder nur, wenn der Verkäufer öffentlich genannt werden darf.
drop policy if exists listings_select on public.listings;
create policy listings_select
  on public.listings
  for select
  to anon, authenticated
  using (
    (
      status::text = 'published'
      and public.seller_is_publicly_listed(seller_id)
    )
    or seller_id = auth.uid()
    or public.is_admin()
  );

comment on policy listings_select on public.listings is
  'Fremde Zeilen nur bei status published und öffentlich nennbarem Verkäufer. Entwurf, Prüfung, Pause, Verkauf und Sperre bleiben unsichtbar.';

drop policy if exists listing_images_select on public.listing_images;
create policy listing_images_select
  on public.listing_images
  for select
  to anon, authenticated
  using (
    exists (
      select 1
      from public.listings
      where public.listings.id = listing_images.listing_id
        and (
          (
            public.listings.status::text = 'published'
            and public.seller_is_publicly_listed(public.listings.seller_id)
          )
          or public.listings.seller_id = auth.uid()
          or public.is_admin()
        )
    )
  );

drop policy if exists listing_media_select on public.listing_media;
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
          (
            public.listings.status::text = 'published'
            and public.seller_is_publicly_listed(public.listings.seller_id)
          )
          or public.listings.seller_id = auth.uid()
          or public.is_admin()
        )
    )
  );
