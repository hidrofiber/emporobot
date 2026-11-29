import {
  SAMPLE_AS_OF,
  SAMPLE_CATEGORIES,
  SAMPLE_CONDITIONS,
  SAMPLE_FX_NOTICE,
  SAMPLE_FX_RATES,
  SAMPLE_LISTINGS,
  SAMPLE_SELLERS,
  SAMPLE_SHIPPING,
  SAMPLE_TIMESTAMP,
} from "./catalog.ts";

const STAMP = `timestamptz '${SAMPLE_TIMESTAMP.replace("T", " ").replace(".000Z", "+00")}'`;

function q(value: string) {
  return `'${value.replace(/'/g, "''")}'`;
}

function userRows() {
  return SAMPLE_SELLERS.map((seller) => `      (${q(seller.id)}::uuid, ${q(seller.email)})`).join(",\n");
}

function categoryValues() {
  return SAMPLE_CATEGORIES.map(
    (row) =>
      `  (${q(row.id)}::uuid, ${q(row.slug)}, ${q(row.nameDe)}, ${q(row.nameEn)}, ${STAMP}, ${STAMP})`,
  ).join(",\n");
}

function conditionValues() {
  return SAMPLE_CONDITIONS.map(
    (row) =>
      `  (${q(row.id)}::uuid, ${q(row.code)}::public.condition_code, ${q(row.labelDe)}, ${q(row.labelEn)}, ${q(row.criteriaDe)}, ${q(row.criteriaEn)}, ${row.sortOrder}, ${STAMP}, ${STAMP})`,
  ).join(",\n");
}

function profileValues() {
  return SAMPLE_SELLERS.map(
    (row) =>
      `  (${q(row.id)}::uuid, ${q(row.displayName)}, ${q(row.sellerType)}::public.seller_type, ${q(row.country)}, ${q(row.locale)}, ${q(row.displayCurrency)}, 'user'::public.user_role, ${STAMP}, ${STAMP})`,
  ).join(",\n");
}

function listingInsert(listing: (typeof SAMPLE_LISTINGS)[number]) {
  const customs = listing.customsNoteDe ? q(listing.customsNoteDe) : "null";
  const defects = listing.knownDefectsDe ? q(listing.knownDefectsDe) : "null";
  return `insert into public.listings (
  id, seller_id, category_id, condition_code, title, description, offer_type,
  price_amount_minor, price_currency, location_country, location_city,
  shipping_options, customs_note, status, known_defects, self_disclosure_confirmed,
  inspection_status, fee_bps, payment_mode, created_at, updated_at
)
select
  ${q(listing.id)}::uuid,
  ${q(listing.sellerId)}::uuid,
  categories.id,
  ${q(listing.condition)}::public.condition_code,
  ${q(listing.title)},
  ${q(listing.descriptionDe)},
  ${q(listing.offerType)}::public.offer_type,
  ${listing.priceAmountMinor},
  ${q(listing.currency)},
  ${q(listing.country)},
  ${q(listing.city)},
  ${q(JSON.stringify(SAMPLE_SHIPPING))}::jsonb,
  ${customs},
  ${q(listing.status)}::public.listing_status,
  ${defects},
  ${listing.selfDisclosureConfirmed ? "true" : "false"},
  'none'::public.inspection_status,
  0,
  'off_platform'::public.payment_mode,
  ${STAMP},
  ${STAMP}
from public.categories
where categories.slug = ${q(listing.category)}
on conflict (id) do update set
  seller_id = excluded.seller_id,
  category_id = excluded.category_id,
  condition_code = excluded.condition_code,
  title = excluded.title,
  description = excluded.description,
  offer_type = excluded.offer_type,
  price_amount_minor = excluded.price_amount_minor,
  price_currency = excluded.price_currency,
  location_country = excluded.location_country,
  location_city = excluded.location_city,
  shipping_options = excluded.shipping_options,
  customs_note = excluded.customs_note,
  status = excluded.status,
  known_defects = excluded.known_defects,
  self_disclosure_confirmed = excluded.self_disclosure_confirmed,
  inspection_status = excluded.inspection_status,
  fee_bps = excluded.fee_bps,
  payment_mode = excluded.payment_mode
where public.listings.seller_id is distinct from excluded.seller_id
   or public.listings.category_id is distinct from excluded.category_id
   or public.listings.condition_code is distinct from excluded.condition_code
   or public.listings.title is distinct from excluded.title
   or public.listings.description is distinct from excluded.description
   or public.listings.offer_type is distinct from excluded.offer_type
   or public.listings.price_amount_minor is distinct from excluded.price_amount_minor
   or public.listings.price_currency is distinct from excluded.price_currency
   or public.listings.location_country is distinct from excluded.location_country
   or public.listings.location_city is distinct from excluded.location_city
   or public.listings.shipping_options is distinct from excluded.shipping_options
   or public.listings.customs_note is distinct from excluded.customs_note
   or public.listings.status is distinct from excluded.status
   or public.listings.known_defects is distinct from excluded.known_defects
   or public.listings.self_disclosure_confirmed is distinct from excluded.self_disclosure_confirmed
   or public.listings.inspection_status is distinct from excluded.inspection_status
   or public.listings.fee_bps is distinct from excluded.fee_bps
   or public.listings.payment_mode is distinct from excluded.payment_mode;`;
}

function mediaInsert(listing: (typeof SAMPLE_LISTINGS)[number]) {
  return `insert into public.listing_media (
  id, listing_id, storage_path, width, height, exif_stripped, sort, created_at, updated_at
) values (
  ${q(listing.mediaId)}::uuid,
  ${q(listing.id)}::uuid,
  ${q(listing.imagePath)},
  640,
  480,
  true,
  0,
  ${STAMP},
  ${STAMP}
)
on conflict (id) do update set
  listing_id = excluded.listing_id,
  storage_path = excluded.storage_path,
  width = excluded.width,
  height = excluded.height,
  exif_stripped = excluded.exif_stripped,
  sort = excluded.sort
where public.listing_media.listing_id is distinct from excluded.listing_id
   or public.listing_media.storage_path is distinct from excluded.storage_path
   or public.listing_media.width is distinct from excluded.width
   or public.listing_media.height is distinct from excluded.height
   or public.listing_media.exif_stripped is distinct from excluded.exif_stripped
   or public.listing_media.sort is distinct from excluded.sort;`;
}

function fxInsert() {
  const values = SAMPLE_FX_RATES.map(
    (row) =>
      `  (${q(row.id)}::uuid, ${q(row.base)}, ${q(row.quote)}, ${row.rate}::numeric, date '${SAMPLE_AS_OF}', 'example', ${STAMP}, ${STAMP})`,
  ).join(",\n");
  return `insert into public.fx_rates (id, base, quote, rate, as_of, source, created_at, updated_at)
values
${values}
on conflict on constraint fx_rates_base_quote_as_of_unique do update set
  id = excluded.id,
  rate = excluded.rate,
  source = excluded.source
where public.fx_rates.id is distinct from excluded.id
   or public.fx_rates.rate is distinct from excluded.rate
   or public.fx_rates.source is distinct from excluded.source;`;
}

export function renderSeedSql() {
  return `-- Beispielkatalog P2. Erzeugt aus db/seed/catalog.ts. Nicht von Hand ändern.
-- Idempotent: ein zweiter Lauf schreibt keine Zeile um.
-- Namen, Städte, Preise und Kurse sind erfunden. Keine echten Marken, keine Fotos.
-- Englische Beschreibungstexte stehen im statischen Snapshot, weil listings.description ein Feld ist.
-- ${SAMPLE_FX_NOTICE.de}

begin;

do $emporobot_seed$
declare
  rec record;
  has_email boolean;
  has_supabase_profile boolean;
begin
  select exists (
    select 1 from information_schema.columns
    where table_schema = 'auth' and table_name = 'users' and column_name = 'email'
  ) into has_email;

  select has_email and exists (
    select 1 from information_schema.columns
    where table_schema = 'auth' and table_name = 'users' and column_name = 'confirmation_token'
  ) and exists (
    select 1 from information_schema.columns
    where table_schema = 'auth' and table_name = 'users' and column_name = 'instance_id'
  ) into has_supabase_profile;

  for rec in
    select * from (values
${userRows()}
    ) as seed_user(id, email)
  loop
    if has_supabase_profile then
      insert into auth.users (
        instance_id, id, aud, role, email, encrypted_password,
        email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
        created_at, updated_at,
        confirmation_token, email_change, email_change_token_new, recovery_token
      ) values (
        '00000000-0000-0000-0000-000000000000',
        rec.id,
        'authenticated',
        'authenticated',
        rec.email,
        '',
        ${STAMP},
        '{"provider":"email","providers":["email"]}'::jsonb,
        '{}'::jsonb,
        ${STAMP},
        ${STAMP},
        '', '', '', ''
      )
      on conflict (id) do nothing;
    elsif has_email then
      insert into auth.users (id, aud, role, email)
      values (rec.id, 'authenticated', 'authenticated', rec.email)
      on conflict (id) do nothing;
    else
      insert into auth.users (id) values (rec.id)
      on conflict (id) do nothing;
    end if;
  end loop;
end
$emporobot_seed$;

insert into public.profiles (
  id, display_name, seller_type, country, locale, display_currency, role, created_at, updated_at
) values
${profileValues()}
on conflict (id) do update set
  display_name = excluded.display_name,
  seller_type = excluded.seller_type,
  country = excluded.country,
  locale = excluded.locale,
  display_currency = excluded.display_currency
where public.profiles.display_name is distinct from excluded.display_name
   or public.profiles.seller_type is distinct from excluded.seller_type
   or public.profiles.country is distinct from excluded.country
   or public.profiles.locale is distinct from excluded.locale
   or public.profiles.display_currency is distinct from excluded.display_currency;

insert into public.categories (id, slug, name_de, name_en, created_at, updated_at)
values
${categoryValues()}
on conflict (slug) do update set
  id = excluded.id,
  name_de = excluded.name_de,
  name_en = excluded.name_en
where public.categories.id is distinct from excluded.id
   or public.categories.name_de is distinct from excluded.name_de
   or public.categories.name_en is distinct from excluded.name_en;

insert into public.condition_levels (
  id, code, label_de, label_en, criteria_de, criteria_en, sort_order, created_at, updated_at
) values
${conditionValues()}
on conflict (code) do update set
  id = excluded.id,
  label_de = excluded.label_de,
  label_en = excluded.label_en,
  criteria_de = excluded.criteria_de,
  criteria_en = excluded.criteria_en,
  sort_order = excluded.sort_order
where public.condition_levels.id is distinct from excluded.id
   or public.condition_levels.label_de is distinct from excluded.label_de
   or public.condition_levels.label_en is distinct from excluded.label_en
   or public.condition_levels.criteria_de is distinct from excluded.criteria_de
   or public.condition_levels.criteria_en is distinct from excluded.criteria_en
   or public.condition_levels.sort_order is distinct from excluded.sort_order;

${fxInsert()}

${SAMPLE_LISTINGS.map((listing) => listingInsert(listing)).join("\n\n")}

${SAMPLE_LISTINGS.map((listing) => mediaInsert(listing)).join("\n\n")}

commit;
`;
}
