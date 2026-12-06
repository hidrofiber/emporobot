import {
  SAMPLE_AS_OF,
  SAMPLE_CATEGORIES,
  SAMPLE_CONDITIONS,
  SAMPLE_DEALER_PROFILES,
  SAMPLE_FX_NOTICE,
  SAMPLE_FX_RATES,
  SAMPLE_LISTINGS,
  SAMPLE_SELLERS,
  SAMPLE_SHIPPING,
  SAMPLE_SUPPORT_EMAIL,
  SAMPLE_TIMESTAMP,
  SAMPLE_TRADER_NOTICES,
} from "./catalog.ts";

const STAMP = `timestamptz '${SAMPLE_TIMESTAMP.replace("T", " ").replace(".000Z", "+00")}'`;

function q(value: string) {
  return `'${value.replace(/'/g, "''")}'`;
}

function sqlText(value: string | null | undefined) {
  const trimmed = value?.trim() ?? "";
  return trimmed ? q(trimmed) : "null";
}

function dealerProfile(n: number) {
  return SAMPLE_DEALER_PROFILES[n as keyof typeof SAMPLE_DEALER_PROFILES];
}

function userRows() {
  return SAMPLE_SELLERS.map((seller) => `      (${q(seller.id)}::uuid, ${q(seller.email)})`).join(",\n");
}

function categoryId(slug: (typeof SAMPLE_LISTINGS)[number]["category"]) {
  const found = SAMPLE_CATEGORIES.find((row) => row.slug === slug);
  if (!found) throw new Error(`Unknown category ${slug}`);
  return found.id;
}

function conditionValues() {
  return SAMPLE_CONDITIONS.map(
    (row) =>
      `  (${q(row.id)}::uuid, ${q(row.code)}::public.condition_code, ${q(row.labelDe)}, ${q(row.labelEn)}, ${q(row.criteriaDe)}, ${q(row.criteriaEn)}, ${row.sortOrder}, ${STAMP}, ${STAMP})`,
  ).join(",\n");
}

function profileValues() {
  return SAMPLE_SELLERS.map((row) => {
    const dealer = dealerProfile(row.n);
    return `  (${q(row.id)}::uuid, ${q(row.displayName)}, ${sqlText(dealer ? row.displayName : null)}, ${sqlText(dealer?.legalForm)}, ${sqlText(dealer?.street)}, ${sqlText(dealer?.postalCode)}, ${sqlText(dealer?.city)}, ${dealer ? q(SAMPLE_SUPPORT_EMAIL) : "null"}, ${q(row.sellerType)}::public.seller_type, ${q(row.country)}, ${q(row.locale)}, ${q(row.displayCurrency)}, 'user'::public.user_role, ${dealer ? "true" : "false"}, ${STAMP}, ${STAMP})`;
  }).join(",\n");
}

function listingInsert(listing: (typeof SAMPLE_LISTINGS)[number]) {
  const customs = listing.customsNoteDe ? q(listing.customsNoteDe) : "null";
  const defects = listing.knownDefectsDe ? q(listing.knownDefectsDe) : "null";
  return `insert into public.listings (
  id, seller_id, category_id, condition_code, title, description, offer_type,
  price_amount_minor, price_currency, location_country, location_city,
  shipping_options, customs_note, status, known_defects, self_disclosure_confirmed,
  inspection_status, fee_bps, payment_mode, vat_mode, created_at, updated_at
)
values (
  ${q(listing.id)}::uuid,
  ${q(listing.sellerId)}::uuid,
  ${q(categoryId(listing.category))}::uuid,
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
  ${q(listing.vatMode)},
  ${STAMP},
  ${STAMP}
)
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
  payment_mode = excluded.payment_mode,
  vat_mode = excluded.vat_mode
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
   or public.listings.payment_mode is distinct from excluded.payment_mode
   or public.listings.vat_mode is distinct from excluded.vat_mode;`;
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

function safetyInsert(listing: (typeof SAMPLE_LISTINGS)[number]) {
  const seller = SAMPLE_SELLERS.find((row) => row.id === listing.sellerId);
  if (!seller || seller.sellerType !== "haendler" || listing.status !== "published") return "";
  const notice = SAMPLE_TRADER_NOTICES[listing.n as keyof typeof SAMPLE_TRADER_NOTICES];
  const dealer = dealerProfile(seller.n);
  const name = notice?.manufacturerName ?? seller.displayName;
  const address = notice?.manufacturerAddress ?? `${dealer?.street ?? ""}, ${dealer?.city ?? listing.city}`;
  const contact = notice?.manufacturerContact ?? `${seller.displayName} Kundendienst, ${dealer?.city ?? listing.city}`;
  const identifier = notice?.productIdentifier ?? `KAT-${listing.n}`;
  const warnings = notice?.safetyWarnings ?? "Nicht ohne Schutzzaun betreiben.";
  const inEu = notice ? notice.manufacturerInEu : true;
  return `insert into public.listing_product_safety (
  listing_id, manufacturer_name, manufacturer_address, manufacturer_contact, manufacturer_in_eu,
  eu_responsible_name, eu_responsible_address, eu_responsible_contact,
  product_identifier, safety_warnings, weee_registration, lucid_number, updated_at
) values (
  ${q(listing.id)}::uuid,
  ${sqlText(name)},
  ${sqlText(address)},
  ${sqlText(contact)},
  ${inEu ? "true" : "false"},
  ${sqlText(notice?.euResponsibleName)},
  ${sqlText(notice?.euResponsibleAddress)},
  ${sqlText(notice?.euResponsibleContact)},
  ${sqlText(identifier)},
  ${sqlText(warnings)},
  ${sqlText(notice?.weeeRegistration)},
  ${sqlText(notice?.lucidNumber)},
  ${STAMP}
)
on conflict (listing_id) do update set
  manufacturer_name = excluded.manufacturer_name,
  manufacturer_address = excluded.manufacturer_address,
  manufacturer_contact = excluded.manufacturer_contact,
  manufacturer_in_eu = excluded.manufacturer_in_eu,
  eu_responsible_name = excluded.eu_responsible_name,
  eu_responsible_address = excluded.eu_responsible_address,
  eu_responsible_contact = excluded.eu_responsible_contact,
  product_identifier = excluded.product_identifier,
  safety_warnings = excluded.safety_warnings,
  weee_registration = excluded.weee_registration,
  lucid_number = excluded.lucid_number
where public.listing_product_safety.manufacturer_name is distinct from excluded.manufacturer_name
   or public.listing_product_safety.manufacturer_address is distinct from excluded.manufacturer_address
   or public.listing_product_safety.manufacturer_contact is distinct from excluded.manufacturer_contact
   or public.listing_product_safety.manufacturer_in_eu is distinct from excluded.manufacturer_in_eu
   or public.listing_product_safety.product_identifier is distinct from excluded.product_identifier
   or public.listing_product_safety.safety_warnings is distinct from excluded.safety_warnings;`;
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
-- Kategorie-IDs setzt die Migration. Dieser Seed schreibt categories nicht
-- und setzt in den Inseraten nur diese festen IDs.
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
  id, display_name, company_name, legal_form, street, postal_code, city, trader_email,
  seller_type, country, locale, display_currency, role, offers_lawful_goods, created_at, updated_at
) values
${profileValues()}
on conflict (id) do update set
  display_name = excluded.display_name,
  company_name = excluded.company_name,
  legal_form = excluded.legal_form,
  street = excluded.street,
  postal_code = excluded.postal_code,
  city = excluded.city,
  trader_email = excluded.trader_email,
  seller_type = excluded.seller_type,
  country = excluded.country,
  locale = excluded.locale,
  display_currency = excluded.display_currency,
  offers_lawful_goods = excluded.offers_lawful_goods
where public.profiles.display_name is distinct from excluded.display_name
   or public.profiles.company_name is distinct from excluded.company_name
   or public.profiles.legal_form is distinct from excluded.legal_form
   or public.profiles.street is distinct from excluded.street
   or public.profiles.postal_code is distinct from excluded.postal_code
   or public.profiles.city is distinct from excluded.city
   or public.profiles.trader_email is distinct from excluded.trader_email
   or public.profiles.seller_type is distinct from excluded.seller_type
   or public.profiles.country is distinct from excluded.country
   or public.profiles.locale is distinct from excluded.locale
   or public.profiles.display_currency is distinct from excluded.display_currency
   or public.profiles.offers_lawful_goods is distinct from excluded.offers_lawful_goods;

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

${SAMPLE_LISTINGS.map((listing) => safetyInsert(listing)).filter(Boolean).join("\n\n")}

commit;
`;
}
