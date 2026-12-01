-- Öffentliche Konten: Profilzeile beim Anlegen in auth.users.
-- Additiv und idempotent. Bereits gemergte Migrationen bleiben unberührt.
-- profiles.role bleibt der Default user. raw_user_meta_data.role,
-- admin und owner werden nicht übernommen und nicht in user_roles geschrieben.

alter table public.profiles
  add column if not exists company_name text;

alter table public.profiles
  add column if not exists vat_id text;

comment on column public.profiles.company_name is
  'Optionaler Firmenname, nur für Kontotyp Händler. Kein Pflichtfeld.';
comment on column public.profiles.vat_id is
  'Optionale USt-IdNr., nur für Kontotyp Händler. Kein Pflichtfeld.';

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
begin
  if jsonb_typeof(meta) is distinct from 'object' then
    meta := '{}'::jsonb;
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
    display_currency
  ) values (
    new.id,
    display,
    seller::public.seller_type,
    company,
    vat,
    country_code,
    loc,
    currency
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

comment on function public.handle_new_user() is
  'Legt public.profiles für einen neuen auth.users-Satz an. Nur Privat oder Händler, Fallback Privat. Die Rolle bleibt user.';

revoke all on function public.handle_new_user() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'supabase_auth_admin') then
    execute 'grant execute on function public.handle_new_user() to supabase_auth_admin';
  end if;
end
$$;

create or replace trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();
