-- Profil nur nach Alters- und Nutzungsbedingungen-Bestätigung.
-- Direkte Inserts durch authenticated entfallen. Bestehende Profile bleiben.

alter table public.profiles
  add column if not exists age_confirmed_at timestamptz,
  add column if not exists terms_accepted_at timestamptz,
  add column if not exists terms_version text;

comment on column public.profiles.age_confirmed_at is
  'Zeitpunkt der Bestätigung, mindestens 18 Jahre alt zu sein.';
comment on column public.profiles.terms_accepted_at is
  'Zeitpunkt der Zustimmung zu den Nutzungsbedingungen.';
comment on column public.profiles.terms_version is
  'Fassung der Nutzungsbedingungen, der zugestimmt wurde. Aktuell 1.0.';

revoke insert on table public.profiles from anon, authenticated;

drop policy if exists profiles_insert_own on public.profiles;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  raw_type text;
  seller text;
  candidate text;
  display text;
  company text;
  vat text;
  loc text;
  country_code text;
  currency text;
  age_ok boolean;
  terms_ok boolean;
begin
  if jsonb_typeof(meta) is distinct from 'object' then
    meta := '{}'::jsonb;
  end if;

  age_ok := lower(btrim(coalesce(meta ->> 'age_confirmed', ''))) in ('true', '1');
  terms_ok := lower(btrim(coalesce(meta ->> 'terms_accepted', ''))) in ('true', '1');
  -- E-Mail- und Google-Registrierung nennen den Anbieter. Direkte Testzeilen ohne Anbieter bleiben unberührt.
  if coalesce(new.raw_app_meta_data ->> 'provider', '') in ('email', 'google')
     and (not age_ok or not terms_ok) then
    return new;
  end if;

  raw_type := lower(btrim(coalesce(meta->>'seller_type', '')));
  if raw_type = '' then
    raw_type := lower(btrim(coalesce(meta->>'account_type', '')));
  end if;

  if raw_type in ('privat', 'private') then
    seller := 'privat';
  elsif raw_type in ('haendler', 'business') then
    seller := 'haendler';
  else
    seller := 'privat';
  end if;

  foreach candidate in array array[
    meta->>'display_name',
    meta->>'full_name',
    meta->>'name'
  ]
  loop
    display := nullif(
      left(btrim(regexp_replace(coalesce(candidate, ''), '[[:cntrl:]]', '', 'g')), 80),
      ''
    );
    exit when display is not null;
  end loop;

  if display is null and new.email is not null then
    display := nullif(left(btrim(split_part(new.email, '@', 1)), 80), '');
  end if;
  if display is null then
    display := 'Konto';
  end if;

  company := null;
  vat := null;
  if seller = 'haendler' then
    company := nullif(
      left(btrim(regexp_replace(coalesce(meta->>'company_name', ''), '[[:cntrl:]]', '', 'g')), 120),
      ''
    );
    vat := nullif(
      left(upper(regexp_replace(btrim(coalesce(meta->>'vat_id', '')), '[^A-Za-z0-9]', '', 'g')), 32),
      ''
    );
  end if;

  loc := lower(btrim(coalesce(meta->>'locale', '')));
  if loc not in ('de', 'en') then
    loc := 'de';
  end if;

  country_code := upper(btrim(coalesce(meta->>'country', '')));
  if country_code !~ '^[A-Z]{2}$' then
    country_code := 'DE';
  end if;

  currency := upper(btrim(coalesce(meta->>'display_currency', '')));
  if currency !~ '^[A-Z]{3}$' then
    currency := 'EUR';
  end if;

  insert into public.profiles (
    id,
    display_name,
    seller_type,
    company_name,
    vat_id,
    country,
    locale,
    display_currency,
    age_confirmed_at,
    terms_accepted_at,
    terms_version
  ) values (
    new.id,
    display,
    seller::public.seller_type,
    company,
    vat,
    country_code,
    loc,
    currency,
    statement_timestamp(),
    statement_timestamp(),
    '1.0'
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

comment on function public.handle_new_user() is
  'Legt public.profiles nur an, wenn Alter und Nutzungsbedingungen bestätigt sind. Rolle bleibt user.';

drop function if exists public.complete_own_profile(boolean, text, text, text, text, text);

create function public.complete_own_profile(
  p_age_confirmed boolean,
  p_terms_accepted boolean,
  p_seller_type text,
  p_company_name text,
  p_vat_id text,
  p_locale text,
  p_display_name text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  raw_type text;
  seller text;
  display text;
  company text;
  vat text;
  loc text;
begin
  if uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  if p_age_confirmed is not true then
    raise exception 'age confirmation required' using errcode = '23514';
  end if;
  if p_terms_accepted is not true then
    raise exception 'terms acceptance required' using errcode = '23514';
  end if;
  if exists (select 1 from public.profiles where id = uid) then
    return;
  end if;

  raw_type := lower(btrim(coalesce(p_seller_type, '')));
  if raw_type in ('privat', 'private') then
    seller := 'privat';
  elsif raw_type in ('haendler', 'business') then
    seller := 'haendler';
  else
    seller := 'privat';
  end if;

  display := nullif(
    left(btrim(regexp_replace(coalesce(p_display_name, ''), '[[:cntrl:]]', '', 'g')), 80),
    ''
  );
  if display is null then
    display := 'Konto';
  end if;

  company := null;
  vat := null;
  if seller = 'haendler' then
    company := nullif(
      left(btrim(regexp_replace(coalesce(p_company_name, ''), '[[:cntrl:]]', '', 'g')), 120),
      ''
    );
    vat := nullif(
      left(upper(regexp_replace(btrim(coalesce(p_vat_id, '')), '[^A-Za-z0-9]', '', 'g')), 32),
      ''
    );
  end if;

  loc := lower(btrim(coalesce(p_locale, '')));
  if loc not in ('de', 'en') then
    loc := 'de';
  end if;

  insert into public.profiles (
    id,
    display_name,
    seller_type,
    company_name,
    vat_id,
    country,
    locale,
    display_currency,
    age_confirmed_at,
    terms_accepted_at,
    terms_version
  ) values (
    uid,
    display,
    seller::public.seller_type,
    company,
    vat,
    'DE',
    loc,
    'EUR',
    statement_timestamp(),
    statement_timestamp(),
    '1.0'
  )
  on conflict (id) do nothing;
end;
$$;

comment on function public.complete_own_profile(boolean, boolean, text, text, text, text, text) is
  'Legt das eigene Profil nach Alters- und Nutzungsbedingungen-Bestätigung an. Ein vorhandenes Profil bleibt.';

revoke all on function public.complete_own_profile(boolean, boolean, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.complete_own_profile(boolean, boolean, text, text, text, text, text) to authenticated;

create or replace function public.profiles_block_private_while_plus_vat()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.seller_type is distinct from 'privat'
     and new.seller_type = 'privat'
     and exists (
       select 1
       from public.listings
       where seller_id = new.id
         and vat_mode = 'plus_vat'
     ) then
    raise exception 'plus_vat listings must be changed before switching to a private account'
      using errcode = '23514';
  end if;
  return new;
end;
$$;

comment on function public.profiles_block_private_while_plus_vat() is
  'Blockiert den Wechsel auf Privat, solange ein Inserat zzgl. MwSt. hat. Die Inserate bleiben unverändert.';

revoke all on function public.profiles_block_private_while_plus_vat() from public, anon, authenticated;

drop trigger if exists profiles_plus_vat_before_private on public.profiles;
create trigger profiles_plus_vat_before_private
  before update of seller_type on public.profiles
  for each row
  execute function public.profiles_block_private_while_plus_vat();
