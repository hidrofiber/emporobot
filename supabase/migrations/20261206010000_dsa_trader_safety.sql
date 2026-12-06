-- DSA-Meldeweg, Händlerkennzeichnung und Produktsicherheit.
-- Additiv. Bestehende Zeilen bleiben gültig. Freigabe unvollständiger
-- Händler-Inserate blockiert nur Sitzungen als anon oder authenticated.

alter table public.profiles
  add column if not exists legal_form text,
  add column if not exists street text,
  add column if not exists postal_code text,
  add column if not exists trader_email text,
  add column if not exists phone text,
  add column if not exists register_name text,
  add column if not exists register_number text,
  add column if not exists offers_lawful_goods boolean not null default false;

alter table public.profiles drop constraint if exists profiles_legal_form_length;
alter table public.profiles
  add constraint profiles_legal_form_length
  check (legal_form is null or char_length(btrim(legal_form, E' \t\r\n')) between 1 and 80);

alter table public.profiles drop constraint if exists profiles_street_length;
alter table public.profiles
  add constraint profiles_street_length
  check (street is null or char_length(btrim(street, E' \t\r\n')) between 1 and 200);

alter table public.profiles drop constraint if exists profiles_postal_code_length;
alter table public.profiles
  add constraint profiles_postal_code_length
  check (postal_code is null or char_length(btrim(postal_code, E' \t\r\n')) between 1 and 16);

alter table public.profiles drop constraint if exists profiles_trader_email_shape;
alter table public.profiles
  add constraint profiles_trader_email_shape
  check (
    trader_email is null
    or (
      trader_email = lower(trader_email)
      and char_length(trader_email) between 3 and 254
      and trader_email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
    )
  );

alter table public.profiles drop constraint if exists profiles_phone_length;
alter table public.profiles
  add constraint profiles_phone_length
  check (phone is null or char_length(btrim(phone, E' \t\r\n')) between 1 and 40);

alter table public.profiles drop constraint if exists profiles_register_name_length;
alter table public.profiles
  add constraint profiles_register_name_length
  check (register_name is null or char_length(btrim(register_name, E' \t\r\n')) between 1 and 120);

alter table public.profiles drop constraint if exists profiles_register_number_length;
alter table public.profiles
  add constraint profiles_register_number_length
  check (register_number is null or char_length(btrim(register_number, E' \t\r\n')) between 1 and 40);

comment on column public.profiles.legal_form is
  'Rechtsform des Händlerkontos. Pflicht vor der Freigabe eines Händler-Inserats.';
comment on column public.profiles.street is
  'Straße und Hausnummer für die Anbieterkennzeichnung am Inserat.';
comment on column public.profiles.trader_email is
  'Öffentliche E-Mail des Händlers am Inserat. Nicht die Anmelde-Adresse.';
comment on column public.profiles.offers_lawful_goods is
  'Händler bestätigt, nur Waren anzubieten, die dem geltenden Recht entsprechen.';

grant update (
  legal_form,
  street,
  postal_code,
  trader_email,
  phone,
  register_name,
  register_number,
  offers_lawful_goods,
  city
) on table public.profiles to authenticated;

create or replace function public.trader_profile_complete(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles as profile
    where profile.id = p_user_id
      and profile.seller_type = 'haendler'
      and char_length(btrim(coalesce(profile.company_name, ''), E' \t\r\n')) between 1 and 200
      and char_length(btrim(coalesce(profile.legal_form, ''), E' \t\r\n')) between 1 and 80
      and char_length(btrim(coalesce(profile.street, ''), E' \t\r\n')) between 1 and 200
      and char_length(btrim(coalesce(profile.postal_code, ''), E' \t\r\n')) between 1 and 16
      and char_length(btrim(coalesce(profile.city, ''), E' \t\r\n')) between 1 and 80
      and profile.country ~ '^[A-Z]{2}$'
      and profile.trader_email = lower(profile.trader_email)
      and char_length(profile.trader_email) between 3 and 254
      and profile.trader_email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
      and profile.offers_lawful_goods
  );
$$;

comment on function public.trader_profile_complete(uuid) is
  'Ob ein Händlerkonto die Pflichtangaben für die Anbieterkennzeichnung hat.';

revoke all on function public.trader_profile_complete(uuid) from public, anon, authenticated;
grant execute on function public.trader_profile_complete(uuid) to authenticated;

create or replace function public.profiles_require_trader_details()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if current_setting('role', true) is distinct from 'authenticated'
     and current_setting('role', true) is distinct from 'anon' then
    return new;
  end if;
  if coalesce(public.is_admin(), false) then
    return new;
  end if;
  if new.seller_type::text is distinct from 'haendler' then
    return new;
  end if;
  if char_length(btrim(coalesce(new.company_name, ''), E' \t\r\n')) between 1 and 200
     and char_length(btrim(coalesce(new.legal_form, ''), E' \t\r\n')) between 1 and 80
     and char_length(btrim(coalesce(new.street, ''), E' \t\r\n')) between 1 and 200
     and char_length(btrim(coalesce(new.postal_code, ''), E' \t\r\n')) between 1 and 16
     and char_length(btrim(coalesce(new.city, ''), E' \t\r\n')) between 1 and 80
     and new.country ~ '^[A-Z]{2}$'
     and new.trader_email = lower(new.trader_email)
     and char_length(new.trader_email) between 3 and 254
     and new.trader_email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
     and new.offers_lawful_goods then
    return new;
  end if;
  raise exception 'trader_details_required' using errcode = '42501';
end;
$$;

drop trigger if exists profiles_require_trader_details on public.profiles;
create trigger profiles_require_trader_details
  before update on public.profiles
  for each row execute function public.profiles_require_trader_details();

revoke all on function public.profiles_require_trader_details() from public, anon, authenticated;

create table public.listing_product_safety (
  listing_id uuid primary key references public.listings (id) on delete cascade,
  manufacturer_name text,
  manufacturer_address text,
  manufacturer_contact text,
  manufacturer_in_eu boolean,
  eu_responsible_name text,
  eu_responsible_address text,
  eu_responsible_contact text,
  product_identifier text,
  safety_warnings text,
  weee_registration text,
  lucid_number text,
  updated_at timestamptz not null default now(),
  constraint listing_product_safety_name_length check (
    manufacturer_name is null or char_length(btrim(manufacturer_name, E' \t\r\n')) between 1 and 200
  ),
  constraint listing_product_safety_address_length check (
    manufacturer_address is null or char_length(btrim(manufacturer_address, E' \t\r\n')) between 1 and 500
  ),
  constraint listing_product_safety_contact_length check (
    manufacturer_contact is null or char_length(btrim(manufacturer_contact, E' \t\r\n')) between 3 and 300
  ),
  constraint listing_product_safety_eu_name_length check (
    eu_responsible_name is null or char_length(btrim(eu_responsible_name, E' \t\r\n')) between 1 and 200
  ),
  constraint listing_product_safety_eu_address_length check (
    eu_responsible_address is null or char_length(btrim(eu_responsible_address, E' \t\r\n')) between 1 and 500
  ),
  constraint listing_product_safety_eu_contact_length check (
    eu_responsible_contact is null or char_length(btrim(eu_responsible_contact, E' \t\r\n')) between 3 and 300
  ),
  constraint listing_product_safety_identifier_length check (
    product_identifier is null or char_length(btrim(product_identifier, E' \t\r\n')) between 1 and 200
  ),
  constraint listing_product_safety_warnings_length check (
    safety_warnings is null or char_length(btrim(safety_warnings, E' \t\r\n')) between 1 and 4000
  ),
  constraint listing_product_safety_weee_length check (
    weee_registration is null or char_length(btrim(weee_registration, E' \t\r\n')) between 1 and 80
  ),
  constraint listing_product_safety_lucid_length check (
    lucid_number is null or char_length(btrim(lucid_number, E' \t\r\n')) between 1 and 80
  )
);

alter table public.listing_product_safety enable row level security;

comment on table public.listing_product_safety is
  'Angaben nach Art. 19 GPSR für Händler-Inserate. Öffentlich nur über get_public_trader_notice().';

revoke all on table public.listing_product_safety from public, anon, authenticated;
grant select, insert, update, delete on table public.listing_product_safety to authenticated;

create policy listing_product_safety_select
  on public.listing_product_safety
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.listings
      where public.listings.id = listing_product_safety.listing_id
        and (
          public.listings.seller_id = auth.uid()
          or public.is_admin()
        )
    )
  );

create policy listing_product_safety_insert
  on public.listing_product_safety
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.listings
      where public.listings.id = listing_product_safety.listing_id
        and public.listings.seller_id = auth.uid()
    )
  );

create policy listing_product_safety_update
  on public.listing_product_safety
  for update
  to authenticated
  using (
    exists (
      select 1
      from public.listings
      where public.listings.id = listing_product_safety.listing_id
        and public.listings.seller_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1
      from public.listings
      where public.listings.id = listing_product_safety.listing_id
        and public.listings.seller_id = auth.uid()
    )
  );

create policy listing_product_safety_delete
  on public.listing_product_safety
  for delete
  to authenticated
  using (
    exists (
      select 1
      from public.listings
      where public.listings.id = listing_product_safety.listing_id
        and public.listings.seller_id = auth.uid()
    )
  );

create or replace function public.listing_safety_complete(p_listing_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.listing_product_safety as safety
    where safety.listing_id = p_listing_id
      and char_length(btrim(coalesce(safety.manufacturer_name, ''), E' \t\r\n')) between 1 and 200
      and char_length(btrim(coalesce(safety.manufacturer_address, ''), E' \t\r\n')) between 1 and 500
      and safety.manufacturer_contact is not null
      and (
        coalesce(safety.manufacturer_contact ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$', false)
        or coalesce(safety.manufacturer_contact ~ '^https://[^[:space:]]+$', false)
        or coalesce(char_length(btrim(safety.manufacturer_contact, E' \t\r\n')) between 3 and 300, false)
      )
      and char_length(btrim(coalesce(safety.product_identifier, ''), E' \t\r\n')) between 1 and 200
      and char_length(btrim(coalesce(safety.safety_warnings, ''), E' \t\r\n')) between 1 and 4000
      and safety.manufacturer_in_eu is not null
      and (
        coalesce(safety.manufacturer_in_eu, false)
        or (
          safety.eu_responsible_name is not null
          and char_length(btrim(safety.eu_responsible_name, E' \t\r\n')) between 1 and 200
          and safety.eu_responsible_address is not null
          and char_length(btrim(safety.eu_responsible_address, E' \t\r\n')) between 1 and 500
          and safety.eu_responsible_contact is not null
          and (
            coalesce(safety.eu_responsible_contact ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$', false)
            or coalesce(safety.eu_responsible_contact ~ '^https://[^[:space:]]+$', false)
            or coalesce(char_length(btrim(safety.eu_responsible_contact, E' \t\r\n')) between 3 and 300, false)
          )
        )
      )
  );
$$;

comment on function public.listing_safety_complete(uuid) is
  'Ob die Produktsicherheitsangaben für eine Freigabe vollständig sind.';

revoke all on function public.listing_safety_complete(uuid) from public, anon, authenticated;
grant execute on function public.listing_safety_complete(uuid) to authenticated;

create or replace function public.trader_release_block(p_listing_id uuid, p_seller_id uuid)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  kind text;
begin
  select seller_type::text into kind from public.profiles where id = p_seller_id;
  if kind is distinct from 'haendler' then
    return null;
  end if;
  if not public.trader_profile_complete(p_seller_id) then
    return 'trader_details_required';
  end if;
  if not public.listing_safety_complete(p_listing_id) then
    return 'product_safety_required';
  end if;
  return null;
end;
$$;

revoke all on function public.trader_release_block(uuid, uuid) from public, anon, authenticated;

create or replace function public.listings_require_trader_release()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  block text;
begin
  if current_setting('role', true) is distinct from 'authenticated'
     and current_setting('role', true) is distinct from 'anon' then
    return new;
  end if;
  if new.status::text not in ('published', 'pending_review') then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.status::text = new.status::text then
    return new;
  end if;
  block := public.trader_release_block(new.id, new.seller_id);
  if block is not null then
    raise exception '%', block using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists listings_z_trader_release on public.listings;
create trigger listings_z_trader_release
  before insert or update of status on public.listings
  for each row execute function public.listings_require_trader_release();

revoke all on function public.listings_require_trader_release() from public, anon, authenticated;

create or replace function public.listing_safety_keep_published()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  listing_status text;
  seller_kind text;
  target uuid;
  complete boolean;
begin
  if current_setting('role', true) is distinct from 'authenticated'
     and current_setting('role', true) is distinct from 'anon' then
    if tg_op = 'DELETE' then
      return old;
    end if;
    return new;
  end if;

  target := case when tg_op = 'DELETE' then old.listing_id else new.listing_id end;
  select listing.status::text, profile.seller_type::text
    into listing_status, seller_kind
  from public.listings as listing
  join public.profiles as profile on profile.id = listing.seller_id
  where listing.id = target;

  if listing_status is distinct from 'published' or seller_kind is distinct from 'haendler' then
    if tg_op = 'DELETE' then
      return old;
    end if;
    return new;
  end if;

  if tg_op = 'DELETE' then
    raise exception 'product_safety_required' using errcode = '42501';
  end if;

  complete := coalesce(
    char_length(btrim(coalesce(new.manufacturer_name, ''), E' \t\r\n')) between 1 and 200
    and char_length(btrim(coalesce(new.manufacturer_address, ''), E' \t\r\n')) between 1 and 500
    and new.manufacturer_contact is not null
    and (
      coalesce(new.manufacturer_contact ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$', false)
      or coalesce(new.manufacturer_contact ~ '^https://[^[:space:]]+$', false)
      or coalesce(char_length(btrim(new.manufacturer_contact, E' \t\r\n')) between 3 and 300, false)
    )
    and char_length(btrim(coalesce(new.product_identifier, ''), E' \t\r\n')) between 1 and 200
    and char_length(btrim(coalesce(new.safety_warnings, ''), E' \t\r\n')) between 1 and 4000
    and new.manufacturer_in_eu is not null
    and (
      coalesce(new.manufacturer_in_eu, false)
      or (
        new.eu_responsible_name is not null
        and char_length(btrim(new.eu_responsible_name, E' \t\r\n')) between 1 and 200
        and new.eu_responsible_address is not null
        and char_length(btrim(new.eu_responsible_address, E' \t\r\n')) between 1 and 500
        and new.eu_responsible_contact is not null
        and (
          coalesce(new.eu_responsible_contact ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$', false)
          or coalesce(new.eu_responsible_contact ~ '^https://[^[:space:]]+$', false)
          or coalesce(char_length(btrim(new.eu_responsible_contact, E' \t\r\n')) between 3 and 300, false)
        )
      )
    ),
    false
  );
  if not complete then
    raise exception 'product_safety_required' using errcode = '42501';
  end if;
  return new;
end;
$$;

comment on function public.listing_safety_keep_published() is
  'Veröffentlichte Händler-Inserate behalten vollständige GPSR-Angaben. Andere Rollen als anon und authenticated bleiben unberührt, ebenso schon veröffentlichte Inserate ohne Zeile.';

revoke all on function public.listing_safety_keep_published() from public, anon, authenticated;

drop trigger if exists listing_product_safety_keep_published on public.listing_product_safety;
create trigger listing_product_safety_keep_published
  before insert or update or delete on public.listing_product_safety
  for each row execute function public.listing_safety_keep_published();

create or replace function public.get_public_trader_notice(p_listing_id uuid)
returns table (
  listing_id uuid,
  legal_name text,
  legal_form text,
  street text,
  postal_code text,
  city text,
  country_code text,
  email text,
  phone text,
  register_name text,
  register_number text,
  vat_id text,
  manufacturer_name text,
  manufacturer_address text,
  manufacturer_contact text,
  manufacturer_in_eu boolean,
  eu_responsible_name text,
  eu_responsible_address text,
  eu_responsible_contact text,
  product_identifier text,
  safety_warnings text,
  weee_registration text,
  lucid_number text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    listing.id,
    profile.company_name,
    profile.legal_form,
    profile.street,
    profile.postal_code,
    profile.city,
    profile.country,
    profile.trader_email,
    profile.phone,
    profile.register_name,
    profile.register_number,
    profile.vat_id,
    safety.manufacturer_name,
    safety.manufacturer_address,
    safety.manufacturer_contact,
    safety.manufacturer_in_eu,
    safety.eu_responsible_name,
    safety.eu_responsible_address,
    safety.eu_responsible_contact,
    safety.product_identifier,
    safety.safety_warnings,
    safety.weee_registration,
    safety.lucid_number
  from public.listings as listing
  join public.profiles as profile on profile.id = listing.seller_id
  left join public.listing_product_safety as safety on safety.listing_id = listing.id
  where listing.id = p_listing_id
    and listing.status::text = 'published'
    and profile.seller_type = 'haendler'
    and public.seller_is_publicly_listed(profile.id);
$$;

comment on function public.get_public_trader_notice(uuid) is
  'Anbieter- und Produktsicherheitsangaben eines veröffentlichten Händler-Inserats. Straße und E-Mail sind hier absichtlich öffentlich.';

revoke all on function public.get_public_trader_notice(uuid) from public, anon, authenticated;
grant execute on function public.get_public_trader_notice(uuid) to anon, authenticated;

-- Öffentliche Meldungen: Name und E-Mail nur bei Kindesmissbrauch optional.
alter table public.content_reports
  alter column reporter_name drop not null,
  alter column reporter_email drop not null;

alter table public.content_reports
  add column if not exists category text,
  add column if not exists content_ref text,
  add column if not exists rate_hash text,
  add column if not exists reporter_locale text,
  add column if not exists ack_sent_at timestamptz,
  add column if not exists legal_basis text;

alter table public.content_reports drop constraint if exists content_reports_name_length;
alter table public.content_reports drop constraint if exists content_reports_email_shape;
alter table public.content_reports drop constraint if exists content_reports_identity_required;
alter table public.content_reports drop constraint if exists content_reports_category_known;
alter table public.content_reports drop constraint if exists content_reports_content_ref_length;
alter table public.content_reports drop constraint if exists content_reports_rate_hash_shape;
alter table public.content_reports drop constraint if exists content_reports_locale_known;
alter table public.content_reports drop constraint if exists content_reports_legal_basis_length;

alter table public.content_reports
  add constraint content_reports_category_known check (
    category is null
    or category in (
      'counterfeit',
      'prohibited',
      'ip',
      'child_sexual_abuse',
      'product_safety',
      'other'
    )
  );

alter table public.content_reports
  add constraint content_reports_identity_required check (
    (
      status = 'closed'
      and (reporter_name is null or char_length(btrim(reporter_name, E' \t\r\n')) between 1 and 200)
      and (
        reporter_email is null
        or (
          reporter_email = lower(reporter_email)
          and char_length(reporter_email) between 3 and 254
          and reporter_email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
        )
      )
    )
    or (
      category = 'child_sexual_abuse'
      and (reporter_name is null or char_length(btrim(reporter_name, E' \t\r\n')) between 1 and 200)
      and (
        reporter_email is null
        or (
          reporter_email = lower(reporter_email)
          and char_length(reporter_email) between 3 and 254
          and reporter_email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
        )
      )
    )
    or (
      category is distinct from 'child_sexual_abuse'
      and reporter_name is not null
      and char_length(btrim(reporter_name, E' \t\r\n')) between 1 and 200
      and reporter_email is not null
      and reporter_email = lower(reporter_email)
      and char_length(reporter_email) between 3 and 254
      and reporter_email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
    )
  );

alter table public.content_reports
  add constraint content_reports_content_ref_length check (
    content_ref is null or char_length(btrim(content_ref, E' \t\r\n')) between 1 and 500
  );

alter table public.content_reports
  add constraint content_reports_rate_hash_shape check (
    rate_hash is null or rate_hash ~ '^[0-9a-f]{64}$'
  );

alter table public.content_reports
  add constraint content_reports_locale_known check (
    reporter_locale is null or reporter_locale in ('de', 'en')
  );

alter table public.content_reports
  add constraint content_reports_legal_basis_length check (
    legal_basis is null or char_length(btrim(legal_basis, E' \t\r\n')) between 1 and 500
  );

create index if not exists content_reports_rate_hash_idx
  on public.content_reports (rate_hash, created_at desc);

comment on column public.content_reports.rate_hash is
  'SHA-256 aus Pepper und der vom Edge-Gateway gesetzten Adresse. Die Adresse selbst wird nicht gespeichert.';

create table public.report_rate_pepper (
  id boolean primary key default true check (id),
  pepper text not null
);

alter table public.report_rate_pepper enable row level security;

insert into public.report_rate_pepper (pepper)
values (replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''))
on conflict (id) do nothing;

revoke all on table public.report_rate_pepper from public, anon, authenticated;

comment on table public.report_rate_pepper is
  'Pepper für die Ratenbegrenzung öffentlicher Meldungen. Kein Lesezugriff für Clients.';

create or replace function public.report_rate_pepper()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select pepper from public.report_rate_pepper where id;
$$;

revoke all on function public.report_rate_pepper() from public, anon, authenticated;

create or replace function public.submit_public_content_report(
  p_content_ref text,
  p_category text,
  p_subject text,
  p_statement text,
  p_reporter_name text,
  p_reporter_email text,
  p_good_faith boolean,
  p_rate_hash text,
  p_locale text
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_id uuid;
  clean_name text;
  clean_email text;
  clean_ref text;
  clean_statement text;
  locator uuid;
  listing_status text;
  seller_state text;
begin
  if coalesce(p_good_faith, false) is distinct from true then
    raise exception 'good faith required' using errcode = '42501';
  end if;
  if p_category not in (
    'counterfeit', 'prohibited', 'ip', 'child_sexual_abuse', 'product_safety', 'other'
  ) then
    raise exception 'invalid_report' using errcode = '42501';
  end if;
  clean_ref := nullif(btrim(coalesce(p_content_ref, ''), E' \t\r\n'), '');
  clean_statement := nullif(btrim(coalesce(p_statement, ''), E' \t\r\n'), '');
  if clean_ref is null or char_length(clean_ref) > 500
     or clean_statement is null or char_length(clean_statement) > 4000
     or nullif(btrim(coalesce(p_subject, ''), E' \t\r\n'), '') is null
     or char_length(btrim(p_subject, E' \t\r\n')) > 200 then
    raise exception 'invalid_report' using errcode = '42501';
  end if;
  if p_rate_hash is null or p_rate_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'invalid_report' using errcode = '42501';
  end if;
  clean_name := nullif(btrim(coalesce(p_reporter_name, ''), E' \t\r\n'), '');
  clean_email := nullif(lower(btrim(coalesce(p_reporter_email, ''), E' \t\r\n')), '');
  if clean_name is not null and char_length(clean_name) > 200 then
    raise exception 'invalid_report' using errcode = '42501';
  end if;
  if clean_email is not null and (
    char_length(clean_email) > 254
    or clean_email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
  ) then
    raise exception 'invalid_report' using errcode = '42501';
  end if;
  if p_category is distinct from 'child_sexual_abuse'
     and (clean_name is null or clean_email is null) then
    raise exception 'identity required' using errcode = '42501';
  end if;
  if (
    select count(*)
    from public.content_reports
    where rate_hash = p_rate_hash
      and created_at > now() - interval '1 hour'
  ) >= 5 then
    raise exception 'rate_limited' using errcode = '42501';
  end if;
  if clean_email is not null and (
    select count(*)
    from public.content_reports
    where reporter_email = clean_email
      and created_at > now() - interval '1 hour'
  ) >= 10 then
    raise exception 'rate_limited' using errcode = '42501';
  end if;
  -- Fallback, wenn jemand die Plattform-Adresse rotiert. Zählt nur öffentliche Meldungen.
  if (
    select count(*)
    from public.content_reports
    where rate_hash is not null
      and created_at > now() - interval '1 hour'
  ) >= 30 then
    raise exception 'rate_limited' using errcode = '42501';
  end if;

  locator := substring(clean_ref from '([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})')::uuid;
  if locator is not null then
    select listing.status::text, account.status
      into listing_status, seller_state
    from public.listings as listing
    left join public.account_states as account on account.user_id = listing.seller_id
    where listing.id = locator;
    if listing_status is distinct from 'published' or seller_state in ('restricted', 'suspended') then
      locator := null;
    end if;
  end if;

  insert into public.content_reports (
    listing_id,
    subject,
    statement,
    reporter_name,
    reporter_email,
    good_faith,
    urgent,
    category,
    content_ref,
    rate_hash,
    reporter_locale
  ) values (
    locator,
    btrim(p_subject, E' \t\r\n'),
    clean_statement,
    clean_name,
    clean_email,
    true,
    p_category = 'child_sexual_abuse',
    p_category,
    clean_ref,
    p_rate_hash,
    case when p_locale = 'en' then 'en' else 'de' end
  )
  returning id into new_id;

  if locator is not null and not exists (
    select 1
    from public.listing_reviews
    where listing_id = locator
      and reason = 'reported'
      and status = 'open'
  ) then
    insert into public.listing_reviews (listing_id, reason, report_id)
    values (locator, 'reported', new_id);
  end if;

  return new_id;
end;
$$;

comment on function public.submit_public_content_report(text, text, text, text, text, text, boolean, text, text) is
  'Öffentliche Meldung nach Art. 16 DSA. Nur die Edge Function ruft sie auf. Speichert keine Client-Adresse.';

revoke all on function public.submit_public_content_report(text, text, text, text, text, text, boolean, text, text)
  from public, anon, authenticated;

drop function if exists public.submit_content_report(uuid, text, text, text, text, boolean, boolean);

create function public.submit_content_report(
  p_listing_id uuid,
  p_subject text,
  p_statement text,
  p_reporter_name text,
  p_reporter_email text,
  p_good_faith boolean,
  p_urgent boolean,
  p_category text default null
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_id uuid;
  clean_name text;
  clean_email text;
  listing_status text;
  seller_state text;
begin
  if auth.uid() is null then
    raise exception 'sign-in required' using errcode = '42501';
  end if;
  if coalesce(p_good_faith, false) is distinct from true then
    raise exception 'good faith required' using errcode = '42501';
  end if;
  if p_category is not null and p_category not in (
    'counterfeit', 'prohibited', 'ip', 'child_sexual_abuse', 'product_safety', 'other'
  ) then
    raise exception 'invalid_report' using errcode = '42501';
  end if;
  clean_name := nullif(btrim(coalesce(p_reporter_name, ''), E' \t\r\n'), '');
  clean_email := nullif(lower(btrim(coalesce(p_reporter_email, ''), E' \t\r\n')), '');
  if p_category is distinct from 'child_sexual_abuse'
     and (clean_name is null or clean_email is null) then
    raise exception 'identity required' using errcode = '42501';
  end if;
  if p_listing_id is not null then
    select listing.status::text, account.status
      into listing_status, seller_state
    from public.listings as listing
    left join public.account_states as account on account.user_id = listing.seller_id
    where listing.id = p_listing_id;
    if listing_status is distinct from 'published'
       or seller_state in ('restricted', 'suspended') then
      raise exception 'not found' using errcode = 'P0002';
    end if;
  end if;
  if (
    select count(*)
    from public.content_reports
    where created_at > now() - interval '1 hour'
      and (
        (clean_email is not null and reporter_email = clean_email)
        or reporter_user_id = auth.uid()
      )
  ) >= 10 then
    raise exception 'rate_limited' using errcode = '42501';
  end if;

  insert into public.content_reports (
    listing_id,
    subject,
    statement,
    reporter_name,
    reporter_email,
    good_faith,
    urgent,
    reporter_user_id,
    category,
    content_ref
  ) values (
    p_listing_id,
    btrim(p_subject, E' \t\r\n'),
    btrim(p_statement, E' \t\r\n'),
    clean_name,
    clean_email,
    true,
    coalesce(p_urgent, false) or coalesce(p_category = 'child_sexual_abuse', false),
    auth.uid(),
    p_category,
    case when p_listing_id is null then null else p_listing_id::text end
  )
  returning id into new_id;

  if p_listing_id is not null and not exists (
    select 1
    from public.listing_reviews
    where listing_id = p_listing_id
      and reason = 'reported'
      and status = 'open'
  ) then
    insert into public.listing_reviews (listing_id, reason, report_id)
    values (p_listing_id, 'reported', new_id);
  end if;

  return new_id;
end;
$$;

revoke all on function public.submit_content_report(uuid, text, text, text, text, boolean, boolean, text)
  from public, anon, authenticated;
grant execute on function public.submit_content_report(uuid, text, text, text, text, boolean, boolean, text)
  to authenticated;

alter table public.listing_reviews
  add column if not exists legal_basis text,
  add column if not exists measure text;

alter table public.listing_reviews drop constraint if exists listing_reviews_legal_basis_length;
alter table public.listing_reviews drop constraint if exists listing_reviews_measure_known;
alter table public.listing_reviews
  add constraint listing_reviews_legal_basis_length
  check (legal_basis is null or char_length(btrim(legal_basis, E' \t\r\n')) between 1 and 500);
alter table public.listing_reviews
  add constraint listing_reviews_measure_known
  check (measure is null or measure in ('rejected', 'hidden', 'removed'));

alter table public.listings
  add column if not exists removed_at timestamptz;

comment on column public.listings.removed_at is
  'Gesetzt, wenn eine Moderation das Inserat entfernt. Der Status wird dabei hidden.';

alter table public.account_states
  add column if not exists decision_reason text,
  add column if not exists legal_basis text,
  add column if not exists based_on_report boolean not null default false;

alter table public.account_states drop constraint if exists account_states_decision_reason_length;
alter table public.account_states drop constraint if exists account_states_legal_basis_length;
alter table public.account_states
  add constraint account_states_decision_reason_length
  check (decision_reason is null or char_length(btrim(decision_reason, E' \t\r\n')) between 1 and 2000);
alter table public.account_states
  add constraint account_states_legal_basis_length
  check (legal_basis is null or char_length(btrim(legal_basis, E' \t\r\n')) between 1 and 500);

create table public.moderation_notices (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  measure text not null,
  facts text not null,
  legal_basis text not null,
  based_on_report boolean not null default false,
  report_id uuid references public.content_reports (id) on delete set null,
  affected_user_id uuid,
  listing_id uuid,
  reporter_notified_at timestamptz,
  user_notified_at timestamptz,
  constraint moderation_notices_measure_known check (
    measure in (
      'listing_rejected',
      'listing_hidden',
      'listing_removed',
      'account_restricted',
      'account_suspended',
      'report_closed'
    )
  ),
  constraint moderation_notices_facts_length check (char_length(btrim(facts, E' \t\r\n')) between 1 and 2000),
  constraint moderation_notices_basis_length check (char_length(btrim(legal_basis, E' \t\r\n')) between 1 and 500)
);

alter table public.moderation_notices enable row level security;

comment on table public.moderation_notices is
  'Grundlage der Entscheidungs-Mails. Lesen nur is_admin(). Schreiben nur die Admin-Funktionen.';

revoke all on table public.moderation_notices from public, anon, authenticated;
grant select on table public.moderation_notices to authenticated;

create policy moderation_notices_select
  on public.moderation_notices
  for select
  to authenticated
  using (public.is_admin());

create index moderation_notices_listing_idx
  on public.moderation_notices (listing_id, created_at desc);
create index moderation_notices_user_idx
  on public.moderation_notices (affected_user_id, created_at desc);

create or replace function public.clean_moderation_text(p_value text, p_max integer, p_label text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  clean text;
begin
  clean := nullif(btrim(coalesce(p_value, ''), E' \t\r\n'), '');
  if clean is null or char_length(clean) > p_max then
    raise exception '%', p_label using errcode = '42501';
  end if;
  return clean;
end;
$$;

revoke all on function public.clean_moderation_text(text, integer, text) from public, anon, authenticated;

drop function if exists public.admin_decide_listing(uuid, text, text);

create function public.admin_decide_listing(
  p_id uuid,
  p_decision text,
  p_reason text,
  p_legal_basis text default null,
  p_measure text default null
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid;
  rev public.listing_reviews%rowtype;
  clean text;
  basis text;
  chosen text;
  notice_measure text;
  seller uuid;
  block text;
  audit_id uuid;
begin
  actor := public.require_admin();
  if p_decision not in ('approved', 'rejected') then
    raise exception 'not found' using errcode = 'P0002';
  end if;
  clean := nullif(btrim(coalesce(p_reason, ''), E' \t\r\n'), '');
  if p_decision = 'rejected' and (clean is null or char_length(clean) > 2000) then
    raise exception 'reason required' using errcode = '42501';
  end if;
  if clean is not null and char_length(clean) > 2000 then
    raise exception 'reason required' using errcode = '42501';
  end if;

  select * into rev from public.listing_reviews where id = p_id and status = 'open';
  if not found then
    raise exception 'not found' using errcode = 'P0002';
  end if;

  if p_decision = 'rejected' then
    basis := public.clean_moderation_text(p_legal_basis, 500, 'legal basis required');
    chosen := coalesce(nullif(btrim(coalesce(p_measure, ''), E' \t\r\n'), ''), 'rejected');
    if chosen not in ('rejected', 'hidden', 'removed') then
      raise exception 'invalid_measure' using errcode = '42501';
    end if;
    notice_measure := case chosen
      when 'hidden' then 'listing_hidden'
      when 'removed' then 'listing_removed'
      else 'listing_rejected'
    end;
  end if;

  if p_decision = 'approved' and rev.reason in ('merchant', 'new_customer') then
    select seller_id into seller from public.listings where id = rev.listing_id;
    block := public.trader_release_block(rev.listing_id, seller);
    if block is not null then
      raise exception '%', block using errcode = '42501';
    end if;
  end if;

  update public.listing_reviews
  set status = p_decision,
      decided_at = now(),
      decision_reason = clean,
      legal_basis = basis,
      measure = chosen
  where id = p_id;

  if p_decision = 'rejected' then
    update public.listings
    set status = 'hidden',
        removed_at = case when chosen = 'removed' then now() else removed_at end
    where id = rev.listing_id
      and status::text is distinct from 'sold';
    select seller_id into seller from public.listings where id = rev.listing_id;
    insert into public.moderation_notices (
      measure, facts, legal_basis, based_on_report, report_id, affected_user_id, listing_id
    ) values (
      notice_measure,
      clean,
      basis,
      rev.reason = 'reported',
      rev.report_id,
      seller,
      rev.listing_id
    );
  elsif rev.reason in ('merchant', 'new_customer') then
    update public.listings
    set status = 'published'
    where id = rev.listing_id
      and status::text in ('paused', 'draft', 'hidden', 'pending_review');
  end if;

  audit_id := public.record_admin_audit(
    actor,
    'aal2',
    case when p_decision = 'approved' then 'listing.approve' else 'listing.reject' end,
    'listing_reviews',
    p_id::text,
    jsonb_build_object('status', 'open', 'reason', rev.reason, 'listing_id', rev.listing_id),
    jsonb_build_object('status', p_decision, 'reason', rev.reason, 'listing_id', rev.listing_id, 'measure', chosen),
    coalesce(clean, 'freigegeben')
  );
  return audit_id;
end;
$$;

revoke all on function public.admin_decide_listing(uuid, text, text, text, text) from public, anon, authenticated;
grant execute on function public.admin_decide_listing(uuid, text, text, text, text) to authenticated;

drop function if exists public.admin_set_account_state(uuid, text, text);

create function public.admin_set_account_state(
  p_user_id uuid,
  p_status text,
  p_reason text,
  p_legal_basis text default null,
  p_based_on_report boolean default false
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid;
  previous text;
  clean text;
  basis text;
  audit_id uuid;
  owner_others integer;
  notice_measure text;
begin
  actor := public.require_admin();
  clean := public.require_reason(p_reason);
  if p_status not in ('active', 'restricted', 'suspended') then
    raise exception 'not found' using errcode = 'P0002';
  end if;
  if not exists (select 1 from public.profiles where id = p_user_id) then
    raise exception 'not found' using errcode = 'P0002';
  end if;
  if p_user_id = actor and p_status is distinct from 'active' then
    raise exception 'self_lockout' using errcode = '42501';
  end if;
  if p_status in ('suspended', 'restricted')
     and exists (
       select 1
       from public.user_roles
       where user_id = p_user_id
         and role = 'owner'
     ) then
    select count(*) into owner_others
    from public.user_roles
    where role = 'owner'
      and user_id is distinct from p_user_id;
    if owner_others = 0 then
      raise exception 'last_owner' using errcode = '42501';
    end if;
  end if;
  if p_status in ('restricted', 'suspended') then
    basis := public.clean_moderation_text(p_legal_basis, 500, 'legal basis required');
    notice_measure := case when p_status = 'suspended' then 'account_suspended' else 'account_restricted' end;
  end if;

  select status into previous from public.account_states where user_id = p_user_id;
  insert into public.account_states (user_id, status, decision_reason, legal_basis, based_on_report)
  values (p_user_id, p_status, clean, basis, coalesce(p_based_on_report, false))
  on conflict (user_id) do update
  set status = excluded.status,
      decision_reason = excluded.decision_reason,
      legal_basis = coalesce(excluded.legal_basis, public.account_states.legal_basis),
      based_on_report = excluded.based_on_report,
      updated_at = now();

  if notice_measure is not null then
    insert into public.moderation_notices (
      measure, facts, legal_basis, based_on_report, affected_user_id
    ) values (
      notice_measure,
      clean,
      basis,
      coalesce(p_based_on_report, false),
      p_user_id
    );
  end if;

  audit_id := public.record_admin_audit(
    actor,
    'aal2',
    case
      when p_status = 'suspended' then 'account.suspend'
      when p_status = 'restricted' then 'account.restrict'
      else 'account.restore'
    end,
    'profiles',
    p_user_id::text,
    jsonb_build_object('status', coalesce(previous, 'active')),
    jsonb_build_object('status', p_status),
    clean
  );
  return audit_id;
end;
$$;

revoke all on function public.admin_set_account_state(uuid, text, text, text, boolean) from public, anon, authenticated;
grant execute on function public.admin_set_account_state(uuid, text, text, text, boolean) to authenticated;

drop function if exists public.admin_decide_report(uuid, text, text);

create function public.admin_decide_report(
  p_id uuid,
  p_status text,
  p_reason text,
  p_legal_basis text default null
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid;
  current_status text;
  clean text;
  basis text;
  listing uuid;
  seller uuid;
  audit_id uuid;
begin
  actor := public.require_admin();
  clean := public.require_reason(p_reason);
  if p_status not in ('review', 'closed') then
    raise exception 'not found' using errcode = 'P0002';
  end if;
  if p_status = 'closed' then
    basis := public.clean_moderation_text(p_legal_basis, 500, 'legal basis required');
  end if;

  select status, listing_id into current_status, listing
  from public.content_reports
  where id = p_id
    and status in ('open', 'review');
  if current_status is null then
    raise exception 'not found' using errcode = 'P0002';
  end if;

  update public.content_reports
  set status = p_status,
      decision_reason = clean,
      legal_basis = coalesce(basis, legal_basis),
      decision = case when p_status = 'closed' then clean else decision end,
      decided_at = case when p_status = 'closed' then now() else decided_at end
  where id = p_id;

  if p_status = 'closed' then
    select seller_id into seller from public.listings where id = listing;
    insert into public.moderation_notices (
      measure, facts, legal_basis, based_on_report, report_id, affected_user_id, listing_id
    ) values (
      'report_closed',
      clean,
      basis,
      true,
      p_id,
      seller,
      listing
    );
  end if;

  audit_id := public.record_admin_audit(
    actor,
    'aal2',
    case when p_status = 'closed' then 'report.close' else 'report.review' end,
    'content_reports',
    p_id::text,
    jsonb_build_object('status', current_status),
    jsonb_build_object('status', p_status),
    clean
  );
  return audit_id;
end;
$$;

revoke all on function public.admin_decide_report(uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.admin_decide_report(uuid, text, text, text) to authenticated;

create or replace function public.purge_closed_report_identities()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  removed integer;
begin
  update public.content_reports
  set reporter_name = null,
      reporter_email = null
  where status = 'closed'
    and decided_at is not null
    and decided_at < now() - interval '6 months'
    and (reporter_name is not null or reporter_email is not null);
  get diagnostics removed = row_count;
  return removed;
end;
$$;

comment on function public.purge_closed_report_identities() is
  'Löscht Name und E-Mail sechs Monate nach Abschluss einer Meldung. Die Meldung selbst bleibt. Aufruf durch die Service-Rolle, wie bei den anderen Aufräumfunktionen. Kein Zeitplan in dieser Migration.';

revoke all on function public.purge_closed_report_identities() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    execute 'grant execute on function public.report_rate_pepper() to service_role';
    execute 'grant execute on function public.submit_public_content_report(text, text, text, text, text, text, boolean, text, text) to service_role';
    execute 'grant execute on function public.submit_content_report(uuid, text, text, text, text, boolean, boolean, text) to service_role';
    execute 'grant execute on function public.admin_decide_listing(uuid, text, text, text, text) to service_role';
    execute 'grant execute on function public.admin_set_account_state(uuid, text, text, text, boolean) to service_role';
    execute 'grant execute on function public.admin_decide_report(uuid, text, text, text) to service_role';
    execute 'grant execute on function public.purge_closed_report_identities() to service_role';
    execute 'grant select, update on table public.content_reports, public.moderation_notices, public.profiles, public.listings to service_role';
  end if;
end
$$;
