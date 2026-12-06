-- Beispielkatalog P2. Erzeugt aus db/seed/catalog.ts. Nicht von Hand ändern.
-- Idempotent: ein zweiter Lauf schreibt keine Zeile um.
-- Kategorie-IDs setzt die Migration. Dieser Seed schreibt categories nicht
-- und setzt in den Inseraten nur diese festen IDs.
-- Namen, Städte, Preise und Kurse sind erfunden. Keine echten Marken, keine Fotos.
-- Englische Beschreibungstexte stehen im statischen Snapshot, weil listings.description ein Feld ist.
-- Feste Beispielkurse vom 15.01.2026. Keine EZB-Kurse und keine Live-Daten.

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
      ('c1000000-0000-4000-8000-000000000001'::uuid, 'demo-nebelrad@example.invalid'),
      ('c1000000-0000-4000-8000-000000000002'::uuid, 'demo-lumenkamm@example.invalid'),
      ('c1000000-0000-4000-8000-000000000003'::uuid, 'demo-silbernaht@example.invalid'),
      ('c1000000-0000-4000-8000-000000000004'::uuid, 'demo-brummbein@example.invalid'),
      ('c1000000-0000-4000-8000-000000000005'::uuid, 'demo-klammergut@example.invalid'),
      ('c1000000-0000-4000-8000-000000000006'::uuid, 'demo-laternenhof@example.invalid'),
      ('c1000000-0000-4000-8000-000000000007'::uuid, 'demo-kiesfeder@example.invalid'),
      ('c1000000-0000-4000-8000-000000000008'::uuid, 'demo-quellbach@example.invalid'),
      ('c1000000-0000-4000-8000-000000000009'::uuid, 'demo-federhain@example.invalid'),
      ('c1000000-0000-4000-8000-00000000000a'::uuid, 'demo-dunstmarkt@example.invalid'),
      ('c1000000-0000-4000-8000-00000000000b'::uuid, 'demo-binsenkontor@example.invalid'),
      ('c1000000-0000-4000-8000-00000000000c'::uuid, 'demo-talfuchs@example.invalid'),
      ('c1000000-0000-4000-8000-00000000000d'::uuid, 'demo-moosgelenk@example.invalid')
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
        timestamptz '2026-01-15 12:00:00+00',
        '{"provider":"email","providers":["email"]}'::jsonb,
        '{}'::jsonb,
        timestamptz '2026-01-15 12:00:00+00',
        timestamptz '2026-01-15 12:00:00+00',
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
  ('c1000000-0000-4000-8000-000000000001'::uuid, 'Werkstatt Nebelrad', null, null, null, null, null, null, 'privat'::public.seller_type, 'DE', 'de', 'EUR', 'user'::public.user_role, false, timestamptz '2026-01-15 12:00:00+00', timestamptz '2026-01-15 12:00:00+00'),
  ('c1000000-0000-4000-8000-000000000002'::uuid, 'Atelier Lumenkamm', 'Atelier Lumenkamm', 'SARL', 'Kieskai 2', 'K-02', 'Kieshafen', 'support@emporobot.com', 'haendler'::public.seller_type, 'FR', 'en', 'EUR', 'user'::public.user_role, true, timestamptz '2026-01-15 12:00:00+00', timestamptz '2026-01-15 12:00:00+00'),
  ('c1000000-0000-4000-8000-000000000003'::uuid, 'Kontor Silbernaht', 'Kontor Silbernaht', 'Inc.', 'Silbersteg 4', 'S-04', 'Silberfurt', 'support@emporobot.com', 'haendler'::public.seller_type, 'US', 'en', 'USD', 'user'::public.user_role, true, timestamptz '2026-01-15 12:00:00+00', timestamptz '2026-01-15 12:00:00+00'),
  ('c1000000-0000-4000-8000-000000000004'::uuid, 'Hofstelle Brummbein', null, null, null, null, null, null, 'privat'::public.seller_type, 'CH', 'de', 'CHF', 'user'::public.user_role, false, timestamptz '2026-01-15 12:00:00+00', timestamptz '2026-01-15 12:00:00+00'),
  ('c1000000-0000-4000-8000-000000000005'::uuid, 'Studio Klammergut', 'Studio Klammergut', 'GK', 'Klammersteg 5', 'KK-5', 'Klammerfeld', 'support@emporobot.com', 'haendler'::public.seller_type, 'JP', 'en', 'JPY', 'user'::public.user_role, true, timestamptz '2026-01-15 12:00:00+00', timestamptz '2026-01-15 12:00:00+00'),
  ('c1000000-0000-4000-8000-000000000006'::uuid, 'Laternenhof Waren', null, null, null, null, null, null, 'privat'::public.seller_type, 'GB', 'en', 'GBP', 'user'::public.user_role, false, timestamptz '2026-01-15 12:00:00+00', timestamptz '2026-01-15 12:00:00+00'),
  ('c1000000-0000-4000-8000-000000000007'::uuid, 'Kiesfeder Handel', 'Kiesfeder Handel', 'AB', 'Federsteg 7', 'F-07', 'Federholm', 'support@emporobot.com', 'haendler'::public.seller_type, 'SE', 'en', 'SEK', 'user'::public.user_role, true, timestamptz '2026-01-15 12:00:00+00', timestamptz '2026-01-15 12:00:00+00'),
  ('c1000000-0000-4000-8000-000000000008'::uuid, 'Quellbach Geräte', null, null, null, null, null, null, 'privat'::public.seller_type, 'AT', 'de', 'EUR', 'user'::public.user_role, false, timestamptz '2026-01-15 12:00:00+00', timestamptz '2026-01-15 12:00:00+00'),
  ('c1000000-0000-4000-8000-000000000009'::uuid, 'Federhain Depot', 'Federhain Depot', 'Inc.', 'Ortsteg 9', 'O-09', 'Ortwinkel', 'support@emporobot.com', 'haendler'::public.seller_type, 'CA', 'en', 'CAD', 'user'::public.user_role, true, timestamptz '2026-01-15 12:00:00+00', timestamptz '2026-01-15 12:00:00+00'),
  ('c1000000-0000-4000-8000-00000000000a'::uuid, 'Dunstmarkt Lager', null, null, null, null, null, null, 'privat'::public.seller_type, 'AU', 'en', 'AUD', 'user'::public.user_role, false, timestamptz '2026-01-15 12:00:00+00', timestamptz '2026-01-15 12:00:00+00'),
  ('c1000000-0000-4000-8000-00000000000b'::uuid, 'Binsenkontor', 'Binsenkontor', 'Sp. z o.o.', 'Binsensteg 11', 'B-11', 'Binsenfeld', 'support@emporobot.com', 'haendler'::public.seller_type, 'PL', 'en', 'PLN', 'user'::public.user_role, true, timestamptz '2026-01-15 12:00:00+00', timestamptz '2026-01-15 12:00:00+00'),
  ('c1000000-0000-4000-8000-00000000000c'::uuid, 'Talfuchs Lager', null, null, null, null, null, null, 'privat'::public.seller_type, 'NL', 'en', 'EUR', 'user'::public.user_role, false, timestamptz '2026-01-15 12:00:00+00', timestamptz '2026-01-15 12:00:00+00'),
  ('c1000000-0000-4000-8000-00000000000d'::uuid, 'Moosgelenk Hof', null, null, null, null, null, null, 'privat'::public.seller_type, 'KR', 'en', 'KRW', 'user'::public.user_role, false, timestamptz '2026-01-15 12:00:00+00', timestamptz '2026-01-15 12:00:00+00')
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
  ('b1000000-0000-4000-8000-000000000001'::uuid, 'new'::public.condition_code, 'Neu', 'New', 'Unbenutzt und vollständig. Keine Gebrauchsspuren, Zubehör wie vom Hersteller geliefert, Originalverpackung oder gleichwertig.', 'Unused and complete. No signs of wear, accessories as supplied by the manufacturer, original packaging or equivalent.', 1, timestamptz '2026-01-15 12:00:00+00', timestamptz '2026-01-15 12:00:00+00'),
  ('b1000000-0000-4000-8000-000000000002'::uuid, 'like_new'::public.condition_code, 'Wie neu', 'Like new', 'Kaum benutzt, keine sichtbaren Gebrauchsspuren. Voll funktionsfähig, Zubehör im Wesentlichen vollständig.', 'Barely used, no visible wear. Fully functional, accessories essentially complete.', 2, timestamptz '2026-01-15 12:00:00+00', timestamptz '2026-01-15 12:00:00+00'),
  ('b1000000-0000-4000-8000-000000000003'::uuid, 'good_used'::public.condition_code, 'Gut gebraucht', 'Good used', 'Regulär genutzt, mit leichten Spuren. Voll funktionsfähig. Abweichungen vom Neuzustand sind in der Selbstauskunft zu nennen.', 'Regularly used, with light marks. Fully functional. Anything short of new condition belongs in the seller disclosure.', 3, timestamptz '2026-01-15 12:00:00+00', timestamptz '2026-01-15 12:00:00+00'),
  ('b1000000-0000-4000-8000-000000000004'::uuid, 'used_visible_wear'::public.condition_code, 'Gebraucht mit Gebrauchsspuren', 'Used with visible wear', 'Deutlich genutzt, sichtbare Spuren an Gehäuse oder Verschleißteilen. Funktion ist gegeben. Bekannte Mängel gehören in die Selbstauskunft.', 'Clearly used, with visible marks on the housing or wear parts. Still functional. Known faults belong in the seller disclosure.', 4, timestamptz '2026-01-15 12:00:00+00', timestamptz '2026-01-15 12:00:00+00'),
  ('b1000000-0000-4000-8000-000000000005'::uuid, 'for_parts'::public.condition_code, 'Für Teile / defekt', 'For parts / defective', 'Nicht betriebsbereit oder nur als Ersatzteilspender geeignet. Defekte und fehlende Teile sind vollständig zu beschreiben.', 'Not operational, or useful for spare parts only. Defects and missing parts must be described in full.', 5, timestamptz '2026-01-15 12:00:00+00', timestamptz '2026-01-15 12:00:00+00')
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

insert into public.fx_rates (id, base, quote, rate, as_of, source, created_at, updated_at)
values
  ('f1000000-0000-4000-8000-000000000001'::uuid, 'EUR', 'USD', 1.1000000000::numeric, date '2026-01-15', 'example', timestamptz '2026-01-15 12:00:00+00', timestamptz '2026-01-15 12:00:00+00'),
  ('f1000000-0000-4000-8000-000000000002'::uuid, 'EUR', 'GBP', 0.8500000000::numeric, date '2026-01-15', 'example', timestamptz '2026-01-15 12:00:00+00', timestamptz '2026-01-15 12:00:00+00'),
  ('f1000000-0000-4000-8000-000000000003'::uuid, 'EUR', 'CHF', 0.9500000000::numeric, date '2026-01-15', 'example', timestamptz '2026-01-15 12:00:00+00', timestamptz '2026-01-15 12:00:00+00'),
  ('f1000000-0000-4000-8000-000000000004'::uuid, 'EUR', 'JPY', 160.0000000000::numeric, date '2026-01-15', 'example', timestamptz '2026-01-15 12:00:00+00', timestamptz '2026-01-15 12:00:00+00'),
  ('f1000000-0000-4000-8000-000000000005'::uuid, 'EUR', 'SEK', 11.0000000000::numeric, date '2026-01-15', 'example', timestamptz '2026-01-15 12:00:00+00', timestamptz '2026-01-15 12:00:00+00'),
  ('f1000000-0000-4000-8000-000000000006'::uuid, 'EUR', 'CAD', 1.5000000000::numeric, date '2026-01-15', 'example', timestamptz '2026-01-15 12:00:00+00', timestamptz '2026-01-15 12:00:00+00'),
  ('f1000000-0000-4000-8000-000000000007'::uuid, 'EUR', 'AUD', 1.6500000000::numeric, date '2026-01-15', 'example', timestamptz '2026-01-15 12:00:00+00', timestamptz '2026-01-15 12:00:00+00'),
  ('f1000000-0000-4000-8000-000000000008'::uuid, 'EUR', 'PLN', 4.3000000000::numeric, date '2026-01-15', 'example', timestamptz '2026-01-15 12:00:00+00', timestamptz '2026-01-15 12:00:00+00'),
  ('f1000000-0000-4000-8000-000000000009'::uuid, 'EUR', 'KRW', 1450.0000000000::numeric, date '2026-01-15', 'example', timestamptz '2026-01-15 12:00:00+00', timestamptz '2026-01-15 12:00:00+00')
on conflict on constraint fx_rates_base_quote_as_of_unique do update set
  id = excluded.id,
  rate = excluded.rate,
  source = excluded.source
where public.fx_rates.id is distinct from excluded.id
   or public.fx_rates.rate is distinct from excluded.rate
   or public.fx_rates.source is distinct from excluded.source;

insert into public.listings (
  id, seller_id, category_id, condition_code, title, description, offer_type,
  price_amount_minor, price_currency, location_country, location_city,
  shipping_options, customs_note, status, known_defects, self_disclosure_confirmed,
  inspection_status, fee_bps, payment_mode, vat_mode, created_at, updated_at
)
values (
  'd1000000-0000-4000-8000-000000000001'::uuid,
  'c1000000-0000-4000-8000-000000000001'::uuid,
  'a1000000-0000-4000-8000-000000000002'::uuid,
  'good_used'::public.condition_code,
  'Nebelwerk Gelenkarm',
  'Regulär genutzt. Eine kleine Schramme an der Verkleidung steht in der Beispiel-Selbstauskunft. Betriebsstunden in der Beispiel-Selbstauskunft: 840.',
  'used'::public.offer_type,
  480000,
  'EUR',
  'DE',
  'Nebelstadt',
  '[{"kind":"pickup"},{"kind":"carrier_on_request"}]'::jsonb,
  null,
  'published'::public.listing_status,
  'Kleine Schramme an der Verkleidung.',
  true,
  'none'::public.inspection_status,
  0,
  'off_platform'::public.payment_mode,
  'private_no_vat',
  timestamptz '2026-01-15 12:00:00+00',
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listings.vat_mode is distinct from excluded.vat_mode;

insert into public.listings (
  id, seller_id, category_id, condition_code, title, description, offer_type,
  price_amount_minor, price_currency, location_country, location_city,
  shipping_options, customs_note, status, known_defects, self_disclosure_confirmed,
  inspection_status, fee_bps, payment_mode, vat_mode, created_at, updated_at
)
values (
  'd1000000-0000-4000-8000-000000000002'::uuid,
  'c1000000-0000-4000-8000-000000000003'::uuid,
  'a1000000-0000-4000-8000-000000000002'::uuid,
  'new'::public.condition_code,
  'Silbernaht Schweißarm',
  'Unbenutzt. Der Beispieltext nennt das Gerät vollständig und ohne Gebrauchsspuren.',
  'new'::public.offer_type,
  264000,
  'USD',
  'US',
  'Silberfurt',
  '[{"kind":"pickup"},{"kind":"carrier_on_request"}]'::jsonb,
  'Beispielhinweis zur Ausfuhr, kein amtliches Dokument.',
  'published'::public.listing_status,
  null,
  true,
  'none'::public.inspection_status,
  0,
  'off_platform'::public.payment_mode,
  'plus_vat',
  timestamptz '2026-01-15 12:00:00+00',
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listings.vat_mode is distinct from excluded.vat_mode;

insert into public.listings (
  id, seller_id, category_id, condition_code, title, description, offer_type,
  price_amount_minor, price_currency, location_country, location_city,
  shipping_options, customs_note, status, known_defects, self_disclosure_confirmed,
  inspection_status, fee_bps, payment_mode, vat_mode, created_at, updated_at
)
values (
  'd1000000-0000-4000-8000-000000000003'::uuid,
  'c1000000-0000-4000-8000-000000000004'::uuid,
  'a1000000-0000-4000-8000-000000000002'::uuid,
  'like_new'::public.condition_code,
  'Brummbein Schieber',
  'Kaum genutzt. Die Beispiel-Selbstauskunft nennt keine sichtbaren Spuren. Betriebsstunden in der Beispiel-Selbstauskunft: 60.',
  'used'::public.offer_type,
  285000,
  'CHF',
  'CH',
  'Brummhof',
  '[{"kind":"pickup"},{"kind":"carrier_on_request"}]'::jsonb,
  null,
  'published'::public.listing_status,
  null,
  true,
  'none'::public.inspection_status,
  0,
  'off_platform'::public.payment_mode,
  'private_no_vat',
  timestamptz '2026-01-15 12:00:00+00',
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listings.vat_mode is distinct from excluded.vat_mode;

insert into public.listings (
  id, seller_id, category_id, condition_code, title, description, offer_type,
  price_amount_minor, price_currency, location_country, location_city,
  shipping_options, customs_note, status, known_defects, self_disclosure_confirmed,
  inspection_status, fee_bps, payment_mode, vat_mode, created_at, updated_at
)
values (
  'd1000000-0000-4000-8000-000000000004'::uuid,
  'c1000000-0000-4000-8000-000000000002'::uuid,
  'a1000000-0000-4000-8000-000000000002'::uuid,
  'used_visible_wear'::public.condition_code,
  'Harnischrad Portal',
  'Deutlich genutzt. Die Beispiel-Selbstauskunft nennt Kratzer und ein lockeres Abdeckteil. Betriebsstunden in der Beispiel-Selbstauskunft: 2400.',
  'used'::public.offer_type,
  190000,
  'EUR',
  'FR',
  'Kieshafen',
  '[{"kind":"pickup"},{"kind":"carrier_on_request"}]'::jsonb,
  null,
  'published'::public.listing_status,
  'Kratzer und ein lockeres Abdeckteil.',
  true,
  'none'::public.inspection_status,
  0,
  'off_platform'::public.payment_mode,
  'private_no_vat',
  timestamptz '2026-01-15 12:00:00+00',
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listings.vat_mode is distinct from excluded.vat_mode;

insert into public.listings (
  id, seller_id, category_id, condition_code, title, description, offer_type,
  price_amount_minor, price_currency, location_country, location_city,
  shipping_options, customs_note, status, known_defects, self_disclosure_confirmed,
  inspection_status, fee_bps, payment_mode, vat_mode, created_at, updated_at
)
values (
  'd1000000-0000-4000-8000-000000000005'::uuid,
  'c1000000-0000-4000-8000-000000000008'::uuid,
  'a1000000-0000-4000-8000-000000000002'::uuid,
  'for_parts'::public.condition_code,
  'Knotenrad Etikett',
  'Nicht betriebsbereit. Die Beispiel-Selbstauskunft nennt einen defekten Antrieb und fehlende Kabel. Betriebsstunden in der Beispiel-Selbstauskunft: 6100.',
  'used'::public.offer_type,
  45000,
  'EUR',
  'AT',
  'Quellbach',
  '[{"kind":"pickup"},{"kind":"carrier_on_request"}]'::jsonb,
  null,
  'published'::public.listing_status,
  'Antrieb defekt, Kabel fehlen.',
  true,
  'none'::public.inspection_status,
  0,
  'off_platform'::public.payment_mode,
  'private_no_vat',
  timestamptz '2026-01-15 12:00:00+00',
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listings.vat_mode is distinct from excluded.vat_mode;

insert into public.listings (
  id, seller_id, category_id, condition_code, title, description, offer_type,
  price_amount_minor, price_currency, location_country, location_city,
  shipping_options, customs_note, status, known_defects, self_disclosure_confirmed,
  inspection_status, fee_bps, payment_mode, vat_mode, created_at, updated_at
)
values (
  'd1000000-0000-4000-8000-000000000006'::uuid,
  'c1000000-0000-4000-8000-00000000000b'::uuid,
  'a1000000-0000-4000-8000-000000000002'::uuid,
  'good_used'::public.condition_code,
  'Orbiton Hallenläufer',
  'Regulär genutzt. Eine kleine Schramme an der Verkleidung steht in der Beispiel-Selbstauskunft. Betriebsstunden in der Beispiel-Selbstauskunft: 1500.',
  'used'::public.offer_type,
  860000,
  'PLN',
  'PL',
  'Binsenfeld',
  '[{"kind":"pickup"},{"kind":"carrier_on_request"}]'::jsonb,
  null,
  'published'::public.listing_status,
  'Kleine Schramme an der Verkleidung.',
  true,
  'none'::public.inspection_status,
  0,
  'off_platform'::public.payment_mode,
  'private_no_vat',
  timestamptz '2026-01-15 12:00:00+00',
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listings.vat_mode is distinct from excluded.vat_mode;

insert into public.listings (
  id, seller_id, category_id, condition_code, title, description, offer_type,
  price_amount_minor, price_currency, location_country, location_city,
  shipping_options, customs_note, status, known_defects, self_disclosure_confirmed,
  inspection_status, fee_bps, payment_mode, vat_mode, created_at, updated_at
)
values (
  'd1000000-0000-4000-8000-000000000007'::uuid,
  'c1000000-0000-4000-8000-000000000007'::uuid,
  'a1000000-0000-4000-8000-000000000003'::uuid,
  'new'::public.condition_code,
  'Quellspinne Regalheber',
  'Unbenutzt. Der Beispieltext nennt das Gerät vollständig und ohne Gebrauchsspuren.',
  'new'::public.offer_type,
  1100000,
  'SEK',
  'SE',
  'Federholm',
  '[{"kind":"pickup"},{"kind":"carrier_on_request"}]'::jsonb,
  null,
  'published'::public.listing_status,
  null,
  true,
  'none'::public.inspection_status,
  0,
  'off_platform'::public.payment_mode,
  'private_no_vat',
  timestamptz '2026-01-15 12:00:00+00',
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listings.vat_mode is distinct from excluded.vat_mode;

insert into public.listings (
  id, seller_id, category_id, condition_code, title, description, offer_type,
  price_amount_minor, price_currency, location_country, location_city,
  shipping_options, customs_note, status, known_defects, self_disclosure_confirmed,
  inspection_status, fee_bps, payment_mode, vat_mode, created_at, updated_at
)
values (
  'd1000000-0000-4000-8000-000000000008'::uuid,
  'c1000000-0000-4000-8000-000000000009'::uuid,
  'a1000000-0000-4000-8000-000000000003'::uuid,
  'like_new'::public.condition_code,
  'Kiesrad Lagerläufer',
  'Kaum genutzt. Die Beispiel-Selbstauskunft nennt keine sichtbaren Spuren. Betriebsstunden in der Beispiel-Selbstauskunft: 80.',
  'used'::public.offer_type,
  240000,
  'CAD',
  'CA',
  'Ortwinkel',
  '[{"kind":"pickup"},{"kind":"carrier_on_request"}]'::jsonb,
  null,
  'published'::public.listing_status,
  null,
  true,
  'none'::public.inspection_status,
  0,
  'off_platform'::public.payment_mode,
  'private_no_vat',
  timestamptz '2026-01-15 12:00:00+00',
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listings.vat_mode is distinct from excluded.vat_mode;

insert into public.listings (
  id, seller_id, category_id, condition_code, title, description, offer_type,
  price_amount_minor, price_currency, location_country, location_city,
  shipping_options, customs_note, status, known_defects, self_disclosure_confirmed,
  inspection_status, fee_bps, payment_mode, vat_mode, created_at, updated_at
)
values (
  'd1000000-0000-4000-8000-000000000009'::uuid,
  'c1000000-0000-4000-8000-000000000006'::uuid,
  'a1000000-0000-4000-8000-000000000003'::uuid,
  'good_used'::public.condition_code,
  'Laternenbein Zweiarm',
  'Regulär genutzt. Eine kleine Schramme an der Verkleidung steht in der Beispiel-Selbstauskunft. Betriebsstunden in der Beispiel-Selbstauskunft: 960.',
  'used'::public.offer_type,
  175000,
  'GBP',
  'GB',
  'Laternental',
  '[{"kind":"pickup"},{"kind":"carrier_on_request"}]'::jsonb,
  null,
  'published'::public.listing_status,
  'Kleine Schramme an der Verkleidung.',
  true,
  'none'::public.inspection_status,
  0,
  'off_platform'::public.payment_mode,
  'private_no_vat',
  timestamptz '2026-01-15 12:00:00+00',
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listings.vat_mode is distinct from excluded.vat_mode;

insert into public.listings (
  id, seller_id, category_id, condition_code, title, description, offer_type,
  price_amount_minor, price_currency, location_country, location_city,
  shipping_options, customs_note, status, known_defects, self_disclosure_confirmed,
  inspection_status, fee_bps, payment_mode, vat_mode, created_at, updated_at
)
values (
  'd1000000-0000-4000-8000-00000000000a'::uuid,
  'c1000000-0000-4000-8000-00000000000a'::uuid,
  'a1000000-0000-4000-8000-000000000003'::uuid,
  'used_visible_wear'::public.condition_code,
  'Nachtkamm Sortierer',
  'Deutlich genutzt. Die Beispiel-Selbstauskunft nennt Kratzer und ein lockeres Abdeckteil. Betriebsstunden in der Beispiel-Selbstauskunft: 3200.',
  'used'::public.offer_type,
  198000,
  'AUD',
  'AU',
  'Dunstmarkt',
  '[{"kind":"pickup"},{"kind":"carrier_on_request"}]'::jsonb,
  null,
  'published'::public.listing_status,
  'Kratzer und ein lockeres Abdeckteil.',
  true,
  'none'::public.inspection_status,
  0,
  'off_platform'::public.payment_mode,
  'private_no_vat',
  timestamptz '2026-01-15 12:00:00+00',
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listings.vat_mode is distinct from excluded.vat_mode;

insert into public.listings (
  id, seller_id, category_id, condition_code, title, description, offer_type,
  price_amount_minor, price_currency, location_country, location_city,
  shipping_options, customs_note, status, known_defects, self_disclosure_confirmed,
  inspection_status, fee_bps, payment_mode, vat_mode, created_at, updated_at
)
values (
  'd1000000-0000-4000-8000-00000000000b'::uuid,
  'c1000000-0000-4000-8000-00000000000c'::uuid,
  'a1000000-0000-4000-8000-000000000003'::uuid,
  'for_parts'::public.condition_code,
  'Talfuchs Paketroller',
  'Nicht betriebsbereit. Die Beispiel-Selbstauskunft nennt einen defekten Antrieb und fehlende Kabel. Betriebsstunden in der Beispiel-Selbstauskunft: 4700.',
  'used'::public.offer_type,
  32000,
  'EUR',
  'NL',
  'Talfurt',
  '[{"kind":"pickup"},{"kind":"carrier_on_request"}]'::jsonb,
  null,
  'published'::public.listing_status,
  'Antrieb defekt, Kabel fehlen.',
  true,
  'none'::public.inspection_status,
  0,
  'off_platform'::public.payment_mode,
  'private_no_vat',
  timestamptz '2026-01-15 12:00:00+00',
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listings.vat_mode is distinct from excluded.vat_mode;

insert into public.listings (
  id, seller_id, category_id, condition_code, title, description, offer_type,
  price_amount_minor, price_currency, location_country, location_city,
  shipping_options, customs_note, status, known_defects, self_disclosure_confirmed,
  inspection_status, fee_bps, payment_mode, vat_mode, created_at, updated_at
)
values (
  'd1000000-0000-4000-8000-00000000000c'::uuid,
  'c1000000-0000-4000-8000-000000000001'::uuid,
  'a1000000-0000-4000-8000-000000000004'::uuid,
  'new'::public.condition_code,
  'Staubfuchs Bodenhelfer',
  'Unbenutzt. Der Beispieltext nennt das Gerät vollständig und ohne Gebrauchsspuren.',
  'new'::public.offer_type,
  89000,
  'EUR',
  'DE',
  'Nebelstadt',
  '[{"kind":"pickup"},{"kind":"carrier_on_request"}]'::jsonb,
  null,
  'published'::public.listing_status,
  null,
  true,
  'none'::public.inspection_status,
  0,
  'off_platform'::public.payment_mode,
  'private_no_vat',
  timestamptz '2026-01-15 12:00:00+00',
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listings.vat_mode is distinct from excluded.vat_mode;

insert into public.listings (
  id, seller_id, category_id, condition_code, title, description, offer_type,
  price_amount_minor, price_currency, location_country, location_city,
  shipping_options, customs_note, status, known_defects, self_disclosure_confirmed,
  inspection_status, fee_bps, payment_mode, vat_mode, created_at, updated_at
)
values (
  'd1000000-0000-4000-8000-00000000000d'::uuid,
  'c1000000-0000-4000-8000-00000000000d'::uuid,
  'a1000000-0000-4000-8000-000000000004'::uuid,
  'like_new'::public.condition_code,
  'Moosgelenk Küchenhilfe',
  'Kaum genutzt. Die Beispiel-Selbstauskunft nennt keine sichtbaren Spuren. Betriebsstunden in der Beispiel-Selbstauskunft: 30.',
  'used'::public.offer_type,
  1450000,
  'KRW',
  'KR',
  'Mooshafen',
  '[{"kind":"pickup"},{"kind":"carrier_on_request"}]'::jsonb,
  'Beispielhinweis zur Ausfuhr, kein amtliches Dokument.',
  'published'::public.listing_status,
  null,
  true,
  'none'::public.inspection_status,
  0,
  'off_platform'::public.payment_mode,
  'private_no_vat',
  timestamptz '2026-01-15 12:00:00+00',
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listings.vat_mode is distinct from excluded.vat_mode;

insert into public.listings (
  id, seller_id, category_id, condition_code, title, description, offer_type,
  price_amount_minor, price_currency, location_country, location_city,
  shipping_options, customs_note, status, known_defects, self_disclosure_confirmed,
  inspection_status, fee_bps, payment_mode, vat_mode, created_at, updated_at
)
values (
  'd1000000-0000-4000-8000-00000000000e'::uuid,
  'c1000000-0000-4000-8000-000000000005'::uuid,
  'a1000000-0000-4000-8000-000000000004'::uuid,
  'good_used'::public.condition_code,
  'Glanzmulde Bürste',
  'Regulär genutzt. Eine kleine Schramme an der Verkleidung steht in der Beispiel-Selbstauskunft. Betriebsstunden in der Beispiel-Selbstauskunft: 420.',
  'used'::public.offer_type,
  128000,
  'JPY',
  'JP',
  'Klammerfeld',
  '[{"kind":"pickup"},{"kind":"carrier_on_request"}]'::jsonb,
  null,
  'published'::public.listing_status,
  'Kleine Schramme an der Verkleidung.',
  true,
  'none'::public.inspection_status,
  0,
  'off_platform'::public.payment_mode,
  'private_no_vat',
  timestamptz '2026-01-15 12:00:00+00',
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listings.vat_mode is distinct from excluded.vat_mode;

insert into public.listings (
  id, seller_id, category_id, condition_code, title, description, offer_type,
  price_amount_minor, price_currency, location_country, location_city,
  shipping_options, customs_note, status, known_defects, self_disclosure_confirmed,
  inspection_status, fee_bps, payment_mode, vat_mode, created_at, updated_at
)
values (
  'd1000000-0000-4000-8000-00000000000f'::uuid,
  'c1000000-0000-4000-8000-000000000004'::uuid,
  'a1000000-0000-4000-8000-000000000004'::uuid,
  'used_visible_wear'::public.condition_code,
  'Pfotenrad Hofkarre',
  'Deutlich genutzt. Die Beispiel-Selbstauskunft nennt Kratzer und ein lockeres Abdeckteil. Betriebsstunden in der Beispiel-Selbstauskunft: 1800.',
  'used'::public.offer_type,
  95000,
  'CHF',
  'CH',
  'Brummhof',
  '[{"kind":"pickup"},{"kind":"carrier_on_request"}]'::jsonb,
  null,
  'published'::public.listing_status,
  'Kratzer und ein lockeres Abdeckteil.',
  true,
  'none'::public.inspection_status,
  0,
  'off_platform'::public.payment_mode,
  'private_no_vat',
  timestamptz '2026-01-15 12:00:00+00',
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listings.vat_mode is distinct from excluded.vat_mode;

insert into public.listings (
  id, seller_id, category_id, condition_code, title, description, offer_type,
  price_amount_minor, price_currency, location_country, location_city,
  shipping_options, customs_note, status, known_defects, self_disclosure_confirmed,
  inspection_status, fee_bps, payment_mode, vat_mode, created_at, updated_at
)
values (
  'd1000000-0000-4000-8000-000000000010'::uuid,
  'c1000000-0000-4000-8000-000000000002'::uuid,
  'a1000000-0000-4000-8000-000000000004'::uuid,
  'new'::public.condition_code,
  'Flockenspindel Wickler',
  'Unbenutzt. Der Beispieltext nennt das Gerät vollständig und ohne Gebrauchsspuren.',
  'new'::public.offer_type,
  210000,
  'EUR',
  'FR',
  'Kieshafen',
  '[{"kind":"pickup"},{"kind":"carrier_on_request"}]'::jsonb,
  null,
  'published'::public.listing_status,
  null,
  true,
  'none'::public.inspection_status,
  0,
  'off_platform'::public.payment_mode,
  'private_no_vat',
  timestamptz '2026-01-15 12:00:00+00',
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listings.vat_mode is distinct from excluded.vat_mode;

insert into public.listings (
  id, seller_id, category_id, condition_code, title, description, offer_type,
  price_amount_minor, price_currency, location_country, location_city,
  shipping_options, customs_note, status, known_defects, self_disclosure_confirmed,
  inspection_status, fee_bps, payment_mode, vat_mode, created_at, updated_at
)
values (
  'd1000000-0000-4000-8000-000000000011'::uuid,
  'c1000000-0000-4000-8000-000000000005'::uuid,
  'a1000000-0000-4000-8000-000000000001'::uuid,
  'new'::public.condition_code,
  'Wirbelkamm Bein',
  'Unbenutzt. Der Beispieltext nennt das Gerät vollständig und ohne Gebrauchsspuren.',
  'new'::public.offer_type,
  960000,
  'JPY',
  'JP',
  'Klammerfeld',
  '[{"kind":"pickup"},{"kind":"carrier_on_request"}]'::jsonb,
  'Beispielhinweis zur Ausfuhr, kein amtliches Dokument.',
  'published'::public.listing_status,
  null,
  true,
  'none'::public.inspection_status,
  0,
  'off_platform'::public.payment_mode,
  'private_no_vat',
  timestamptz '2026-01-15 12:00:00+00',
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listings.vat_mode is distinct from excluded.vat_mode;

insert into public.listings (
  id, seller_id, category_id, condition_code, title, description, offer_type,
  price_amount_minor, price_currency, location_country, location_city,
  shipping_options, customs_note, status, known_defects, self_disclosure_confirmed,
  inspection_status, fee_bps, payment_mode, vat_mode, created_at, updated_at
)
values (
  'd1000000-0000-4000-8000-000000000012'::uuid,
  'c1000000-0000-4000-8000-000000000003'::uuid,
  'a1000000-0000-4000-8000-000000000001'::uuid,
  'like_new'::public.condition_code,
  'Lumenkamm Greifhand',
  'Kaum genutzt. Die Beispiel-Selbstauskunft nennt keine sichtbaren Spuren. Betriebsstunden in der Beispiel-Selbstauskunft: 50.',
  'used'::public.offer_type,
  440000,
  'USD',
  'US',
  'Silberfurt',
  '[{"kind":"pickup"},{"kind":"carrier_on_request"}]'::jsonb,
  null,
  'published'::public.listing_status,
  null,
  true,
  'none'::public.inspection_status,
  0,
  'off_platform'::public.payment_mode,
  'private_no_vat',
  timestamptz '2026-01-15 12:00:00+00',
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listings.vat_mode is distinct from excluded.vat_mode;

insert into public.listings (
  id, seller_id, category_id, condition_code, title, description, offer_type,
  price_amount_minor, price_currency, location_country, location_city,
  shipping_options, customs_note, status, known_defects, self_disclosure_confirmed,
  inspection_status, fee_bps, payment_mode, vat_mode, created_at, updated_at
)
values (
  'd1000000-0000-4000-8000-000000000013'::uuid,
  'c1000000-0000-4000-8000-000000000006'::uuid,
  'a1000000-0000-4000-8000-000000000001'::uuid,
  'good_used'::public.condition_code,
  'Binsenarm Montage',
  'Regulär genutzt. Eine kleine Schramme an der Verkleidung steht in der Beispiel-Selbstauskunft. Betriebsstunden in der Beispiel-Selbstauskunft: 1100.',
  'used'::public.offer_type,
  620000,
  'GBP',
  'GB',
  'Laternental',
  '[{"kind":"pickup"},{"kind":"carrier_on_request"}]'::jsonb,
  null,
  'published'::public.listing_status,
  'Kleine Schramme an der Verkleidung.',
  true,
  'none'::public.inspection_status,
  0,
  'off_platform'::public.payment_mode,
  'private_no_vat',
  timestamptz '2026-01-15 12:00:00+00',
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listings.vat_mode is distinct from excluded.vat_mode;

insert into public.listings (
  id, seller_id, category_id, condition_code, title, description, offer_type,
  price_amount_minor, price_currency, location_country, location_city,
  shipping_options, customs_note, status, known_defects, self_disclosure_confirmed,
  inspection_status, fee_bps, payment_mode, vat_mode, created_at, updated_at
)
values (
  'd1000000-0000-4000-8000-000000000014'::uuid,
  'c1000000-0000-4000-8000-000000000009'::uuid,
  'a1000000-0000-4000-8000-000000000001'::uuid,
  'used_visible_wear'::public.condition_code,
  'Ortwinkel Deckenläufer',
  'Deutlich genutzt. Die Beispiel-Selbstauskunft nennt Kratzer und ein lockeres Abdeckteil. Betriebsstunden in der Beispiel-Selbstauskunft: 2700.',
  'used'::public.offer_type,
  510000,
  'CAD',
  'CA',
  'Ortwinkel',
  '[{"kind":"pickup"},{"kind":"carrier_on_request"}]'::jsonb,
  null,
  'published'::public.listing_status,
  'Kratzer und ein lockeres Abdeckteil.',
  true,
  'none'::public.inspection_status,
  0,
  'off_platform'::public.payment_mode,
  'private_no_vat',
  timestamptz '2026-01-15 12:00:00+00',
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listings.vat_mode is distinct from excluded.vat_mode;

insert into public.listings (
  id, seller_id, category_id, condition_code, title, description, offer_type,
  price_amount_minor, price_currency, location_country, location_city,
  shipping_options, customs_note, status, known_defects, self_disclosure_confirmed,
  inspection_status, fee_bps, payment_mode, vat_mode, created_at, updated_at
)
values (
  'd1000000-0000-4000-8000-000000000015'::uuid,
  'c1000000-0000-4000-8000-000000000008'::uuid,
  'a1000000-0000-4000-8000-000000000001'::uuid,
  'for_parts'::public.condition_code,
  'Klammerling Tischgerät',
  'Nicht betriebsbereit. Die Beispiel-Selbstauskunft nennt einen defekten Antrieb und fehlende Kabel. Betriebsstunden in der Beispiel-Selbstauskunft: 3900.',
  'used'::public.offer_type,
  70000,
  'EUR',
  'AT',
  'Quellbach',
  '[{"kind":"pickup"},{"kind":"carrier_on_request"}]'::jsonb,
  null,
  'published'::public.listing_status,
  'Antrieb defekt, Kabel fehlen.',
  true,
  'none'::public.inspection_status,
  0,
  'off_platform'::public.payment_mode,
  'private_no_vat',
  timestamptz '2026-01-15 12:00:00+00',
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listings.vat_mode is distinct from excluded.vat_mode;

insert into public.listings (
  id, seller_id, category_id, condition_code, title, description, offer_type,
  price_amount_minor, price_currency, location_country, location_city,
  shipping_options, customs_note, status, known_defects, self_disclosure_confirmed,
  inspection_status, fee_bps, payment_mode, vat_mode, created_at, updated_at
)
values (
  'd1000000-0000-4000-8000-000000000016'::uuid,
  'c1000000-0000-4000-8000-00000000000a'::uuid,
  'a1000000-0000-4000-8000-000000000005'::uuid,
  'new'::public.condition_code,
  'Dunstkahn Flügel',
  'Unbenutzt. Der Beispieltext nennt das Gerät vollständig und ohne Gebrauchsspuren.',
  'new'::public.offer_type,
  330000,
  'AUD',
  'AU',
  'Dunstmarkt',
  '[{"kind":"pickup"},{"kind":"carrier_on_request"}]'::jsonb,
  null,
  'published'::public.listing_status,
  null,
  true,
  'none'::public.inspection_status,
  0,
  'off_platform'::public.payment_mode,
  'private_no_vat',
  timestamptz '2026-01-15 12:00:00+00',
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listings.vat_mode is distinct from excluded.vat_mode;

insert into public.listings (
  id, seller_id, category_id, condition_code, title, description, offer_type,
  price_amount_minor, price_currency, location_country, location_city,
  shipping_options, customs_note, status, known_defects, self_disclosure_confirmed,
  inspection_status, fee_bps, payment_mode, vat_mode, created_at, updated_at
)
values (
  'd1000000-0000-4000-8000-000000000017'::uuid,
  'c1000000-0000-4000-8000-000000000007'::uuid,
  'a1000000-0000-4000-8000-000000000005'::uuid,
  'like_new'::public.condition_code,
  'Schattenkiel Dachflügel',
  'Kaum genutzt. Die Beispiel-Selbstauskunft nennt keine sichtbaren Spuren. Betriebsstunden in der Beispiel-Selbstauskunft: 25.',
  'used'::public.offer_type,
  2750000,
  'SEK',
  'SE',
  'Federholm',
  '[{"kind":"pickup"},{"kind":"carrier_on_request"}]'::jsonb,
  null,
  'published'::public.listing_status,
  null,
  true,
  'none'::public.inspection_status,
  0,
  'off_platform'::public.payment_mode,
  'private_no_vat',
  timestamptz '2026-01-15 12:00:00+00',
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listings.vat_mode is distinct from excluded.vat_mode;

insert into public.listings (
  id, seller_id, category_id, condition_code, title, description, offer_type,
  price_amount_minor, price_currency, location_country, location_city,
  shipping_options, customs_note, status, known_defects, self_disclosure_confirmed,
  inspection_status, fee_bps, payment_mode, vat_mode, created_at, updated_at
)
values (
  'd1000000-0000-4000-8000-000000000018'::uuid,
  'c1000000-0000-4000-8000-00000000000b'::uuid,
  'a1000000-0000-4000-8000-000000000005'::uuid,
  'used_visible_wear'::public.condition_code,
  'Höhenkamm Flügel',
  'Deutlich genutzt. Die Beispiel-Selbstauskunft nennt Kratzer und ein lockeres Abdeckteil. Betriebsstunden in der Beispiel-Selbstauskunft: 900.',
  'used'::public.offer_type,
  640000,
  'PLN',
  'PL',
  'Binsenfeld',
  '[{"kind":"pickup"},{"kind":"carrier_on_request"}]'::jsonb,
  null,
  'published'::public.listing_status,
  'Kratzer und ein lockeres Abdeckteil.',
  true,
  'none'::public.inspection_status,
  0,
  'off_platform'::public.payment_mode,
  'private_no_vat',
  timestamptz '2026-01-15 12:00:00+00',
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listings.vat_mode is distinct from excluded.vat_mode;

insert into public.listings (
  id, seller_id, category_id, condition_code, title, description, offer_type,
  price_amount_minor, price_currency, location_country, location_city,
  shipping_options, customs_note, status, known_defects, self_disclosure_confirmed,
  inspection_status, fee_bps, payment_mode, vat_mode, created_at, updated_at
)
values (
  'd1000000-0000-4000-8000-000000000019'::uuid,
  'c1000000-0000-4000-8000-000000000001'::uuid,
  'a1000000-0000-4000-8000-000000000002'::uuid,
  'good_used'::public.condition_code,
  'Graupelzange Ersatz',
  'Regulär genutzt. Eine kleine Schramme an der Verkleidung steht in der Beispiel-Selbstauskunft. Betriebsstunden in der Beispiel-Selbstauskunft: 2000.',
  'used'::public.offer_type,
  150000,
  'EUR',
  'DE',
  'Graupelhof',
  '[{"kind":"pickup"},{"kind":"carrier_on_request"}]'::jsonb,
  null,
  'draft'::public.listing_status,
  'Kleine Schramme an der Verkleidung.',
  false,
  'none'::public.inspection_status,
  0,
  'off_platform'::public.payment_mode,
  'private_no_vat',
  timestamptz '2026-01-15 12:00:00+00',
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listings.vat_mode is distinct from excluded.vat_mode;

insert into public.listings (
  id, seller_id, category_id, condition_code, title, description, offer_type,
  price_amount_minor, price_currency, location_country, location_city,
  shipping_options, customs_note, status, known_defects, self_disclosure_confirmed,
  inspection_status, fee_bps, payment_mode, vat_mode, created_at, updated_at
)
values (
  'd1000000-0000-4000-8000-00000000001a'::uuid,
  'c1000000-0000-4000-8000-00000000000c'::uuid,
  'a1000000-0000-4000-8000-000000000005'::uuid,
  'for_parts'::public.condition_code,
  'Nebeldock Prototyp',
  'Nicht betriebsbereit. Die Beispiel-Selbstauskunft nennt einen defekten Antrieb und fehlende Kabel. Betriebsstunden in der Beispiel-Selbstauskunft: 12.',
  'used'::public.offer_type,
  25000,
  'EUR',
  'NL',
  'Nebeldock',
  '[{"kind":"pickup"},{"kind":"carrier_on_request"}]'::jsonb,
  null,
  'hidden'::public.listing_status,
  'Antrieb defekt, Kabel fehlen.',
  true,
  'none'::public.inspection_status,
  0,
  'off_platform'::public.payment_mode,
  'private_no_vat',
  timestamptz '2026-01-15 12:00:00+00',
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listings.vat_mode is distinct from excluded.vat_mode;

insert into public.listings (
  id, seller_id, category_id, condition_code, title, description, offer_type,
  price_amount_minor, price_currency, location_country, location_city,
  shipping_options, customs_note, status, known_defects, self_disclosure_confirmed,
  inspection_status, fee_bps, payment_mode, vat_mode, created_at, updated_at
)
values (
  'd1000000-0000-4000-8000-00000000001b'::uuid,
  'c1000000-0000-4000-8000-000000000007'::uuid,
  'a1000000-0000-4000-8000-000000000003'::uuid,
  'good_used'::public.condition_code,
  'Rauhspindel Stillstand',
  'Regulär genutzt. Eine kleine Schramme an der Verkleidung steht in der Beispiel-Selbstauskunft. Betriebsstunden in der Beispiel-Selbstauskunft: 640.',
  'used'::public.offer_type,
  220000,
  'SEK',
  'SE',
  'Federholm',
  '[{"kind":"pickup"},{"kind":"carrier_on_request"}]'::jsonb,
  null,
  'paused'::public.listing_status,
  'Kleine Schramme an der Verkleidung.',
  true,
  'none'::public.inspection_status,
  0,
  'off_platform'::public.payment_mode,
  'private_no_vat',
  timestamptz '2026-01-15 12:00:00+00',
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listings.vat_mode is distinct from excluded.vat_mode;

insert into public.listing_media (
  id, listing_id, storage_path, width, height, exif_stripped, sort, created_at, updated_at
) values (
  'e1000000-0000-4000-8000-000000000001'::uuid,
  'd1000000-0000-4000-8000-000000000001'::uuid,
  'sample/d1000000-0000-4000-8000-000000000001.svg',
  640,
  480,
  true,
  0,
  timestamptz '2026-01-15 12:00:00+00',
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listing_media.sort is distinct from excluded.sort;

insert into public.listing_media (
  id, listing_id, storage_path, width, height, exif_stripped, sort, created_at, updated_at
) values (
  'e1000000-0000-4000-8000-000000000002'::uuid,
  'd1000000-0000-4000-8000-000000000002'::uuid,
  'sample/d1000000-0000-4000-8000-000000000002.svg',
  640,
  480,
  true,
  0,
  timestamptz '2026-01-15 12:00:00+00',
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listing_media.sort is distinct from excluded.sort;

insert into public.listing_media (
  id, listing_id, storage_path, width, height, exif_stripped, sort, created_at, updated_at
) values (
  'e1000000-0000-4000-8000-000000000003'::uuid,
  'd1000000-0000-4000-8000-000000000003'::uuid,
  'sample/d1000000-0000-4000-8000-000000000003.svg',
  640,
  480,
  true,
  0,
  timestamptz '2026-01-15 12:00:00+00',
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listing_media.sort is distinct from excluded.sort;

insert into public.listing_media (
  id, listing_id, storage_path, width, height, exif_stripped, sort, created_at, updated_at
) values (
  'e1000000-0000-4000-8000-000000000004'::uuid,
  'd1000000-0000-4000-8000-000000000004'::uuid,
  'sample/d1000000-0000-4000-8000-000000000004.svg',
  640,
  480,
  true,
  0,
  timestamptz '2026-01-15 12:00:00+00',
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listing_media.sort is distinct from excluded.sort;

insert into public.listing_media (
  id, listing_id, storage_path, width, height, exif_stripped, sort, created_at, updated_at
) values (
  'e1000000-0000-4000-8000-000000000005'::uuid,
  'd1000000-0000-4000-8000-000000000005'::uuid,
  'sample/d1000000-0000-4000-8000-000000000005.svg',
  640,
  480,
  true,
  0,
  timestamptz '2026-01-15 12:00:00+00',
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listing_media.sort is distinct from excluded.sort;

insert into public.listing_media (
  id, listing_id, storage_path, width, height, exif_stripped, sort, created_at, updated_at
) values (
  'e1000000-0000-4000-8000-000000000006'::uuid,
  'd1000000-0000-4000-8000-000000000006'::uuid,
  'sample/d1000000-0000-4000-8000-000000000006.svg',
  640,
  480,
  true,
  0,
  timestamptz '2026-01-15 12:00:00+00',
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listing_media.sort is distinct from excluded.sort;

insert into public.listing_media (
  id, listing_id, storage_path, width, height, exif_stripped, sort, created_at, updated_at
) values (
  'e1000000-0000-4000-8000-000000000007'::uuid,
  'd1000000-0000-4000-8000-000000000007'::uuid,
  'sample/d1000000-0000-4000-8000-000000000007.svg',
  640,
  480,
  true,
  0,
  timestamptz '2026-01-15 12:00:00+00',
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listing_media.sort is distinct from excluded.sort;

insert into public.listing_media (
  id, listing_id, storage_path, width, height, exif_stripped, sort, created_at, updated_at
) values (
  'e1000000-0000-4000-8000-000000000008'::uuid,
  'd1000000-0000-4000-8000-000000000008'::uuid,
  'sample/d1000000-0000-4000-8000-000000000008.svg',
  640,
  480,
  true,
  0,
  timestamptz '2026-01-15 12:00:00+00',
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listing_media.sort is distinct from excluded.sort;

insert into public.listing_media (
  id, listing_id, storage_path, width, height, exif_stripped, sort, created_at, updated_at
) values (
  'e1000000-0000-4000-8000-000000000009'::uuid,
  'd1000000-0000-4000-8000-000000000009'::uuid,
  'sample/d1000000-0000-4000-8000-000000000009.svg',
  640,
  480,
  true,
  0,
  timestamptz '2026-01-15 12:00:00+00',
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listing_media.sort is distinct from excluded.sort;

insert into public.listing_media (
  id, listing_id, storage_path, width, height, exif_stripped, sort, created_at, updated_at
) values (
  'e1000000-0000-4000-8000-00000000000a'::uuid,
  'd1000000-0000-4000-8000-00000000000a'::uuid,
  'sample/d1000000-0000-4000-8000-00000000000a.svg',
  640,
  480,
  true,
  0,
  timestamptz '2026-01-15 12:00:00+00',
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listing_media.sort is distinct from excluded.sort;

insert into public.listing_media (
  id, listing_id, storage_path, width, height, exif_stripped, sort, created_at, updated_at
) values (
  'e1000000-0000-4000-8000-00000000000b'::uuid,
  'd1000000-0000-4000-8000-00000000000b'::uuid,
  'sample/d1000000-0000-4000-8000-00000000000b.svg',
  640,
  480,
  true,
  0,
  timestamptz '2026-01-15 12:00:00+00',
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listing_media.sort is distinct from excluded.sort;

insert into public.listing_media (
  id, listing_id, storage_path, width, height, exif_stripped, sort, created_at, updated_at
) values (
  'e1000000-0000-4000-8000-00000000000c'::uuid,
  'd1000000-0000-4000-8000-00000000000c'::uuid,
  'sample/d1000000-0000-4000-8000-00000000000c.svg',
  640,
  480,
  true,
  0,
  timestamptz '2026-01-15 12:00:00+00',
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listing_media.sort is distinct from excluded.sort;

insert into public.listing_media (
  id, listing_id, storage_path, width, height, exif_stripped, sort, created_at, updated_at
) values (
  'e1000000-0000-4000-8000-00000000000d'::uuid,
  'd1000000-0000-4000-8000-00000000000d'::uuid,
  'sample/d1000000-0000-4000-8000-00000000000d.svg',
  640,
  480,
  true,
  0,
  timestamptz '2026-01-15 12:00:00+00',
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listing_media.sort is distinct from excluded.sort;

insert into public.listing_media (
  id, listing_id, storage_path, width, height, exif_stripped, sort, created_at, updated_at
) values (
  'e1000000-0000-4000-8000-00000000000e'::uuid,
  'd1000000-0000-4000-8000-00000000000e'::uuid,
  'sample/d1000000-0000-4000-8000-00000000000e.svg',
  640,
  480,
  true,
  0,
  timestamptz '2026-01-15 12:00:00+00',
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listing_media.sort is distinct from excluded.sort;

insert into public.listing_media (
  id, listing_id, storage_path, width, height, exif_stripped, sort, created_at, updated_at
) values (
  'e1000000-0000-4000-8000-00000000000f'::uuid,
  'd1000000-0000-4000-8000-00000000000f'::uuid,
  'sample/d1000000-0000-4000-8000-00000000000f.svg',
  640,
  480,
  true,
  0,
  timestamptz '2026-01-15 12:00:00+00',
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listing_media.sort is distinct from excluded.sort;

insert into public.listing_media (
  id, listing_id, storage_path, width, height, exif_stripped, sort, created_at, updated_at
) values (
  'e1000000-0000-4000-8000-000000000010'::uuid,
  'd1000000-0000-4000-8000-000000000010'::uuid,
  'sample/d1000000-0000-4000-8000-000000000010.svg',
  640,
  480,
  true,
  0,
  timestamptz '2026-01-15 12:00:00+00',
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listing_media.sort is distinct from excluded.sort;

insert into public.listing_media (
  id, listing_id, storage_path, width, height, exif_stripped, sort, created_at, updated_at
) values (
  'e1000000-0000-4000-8000-000000000011'::uuid,
  'd1000000-0000-4000-8000-000000000011'::uuid,
  'sample/d1000000-0000-4000-8000-000000000011.svg',
  640,
  480,
  true,
  0,
  timestamptz '2026-01-15 12:00:00+00',
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listing_media.sort is distinct from excluded.sort;

insert into public.listing_media (
  id, listing_id, storage_path, width, height, exif_stripped, sort, created_at, updated_at
) values (
  'e1000000-0000-4000-8000-000000000012'::uuid,
  'd1000000-0000-4000-8000-000000000012'::uuid,
  'sample/d1000000-0000-4000-8000-000000000012.svg',
  640,
  480,
  true,
  0,
  timestamptz '2026-01-15 12:00:00+00',
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listing_media.sort is distinct from excluded.sort;

insert into public.listing_media (
  id, listing_id, storage_path, width, height, exif_stripped, sort, created_at, updated_at
) values (
  'e1000000-0000-4000-8000-000000000013'::uuid,
  'd1000000-0000-4000-8000-000000000013'::uuid,
  'sample/d1000000-0000-4000-8000-000000000013.svg',
  640,
  480,
  true,
  0,
  timestamptz '2026-01-15 12:00:00+00',
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listing_media.sort is distinct from excluded.sort;

insert into public.listing_media (
  id, listing_id, storage_path, width, height, exif_stripped, sort, created_at, updated_at
) values (
  'e1000000-0000-4000-8000-000000000014'::uuid,
  'd1000000-0000-4000-8000-000000000014'::uuid,
  'sample/d1000000-0000-4000-8000-000000000014.svg',
  640,
  480,
  true,
  0,
  timestamptz '2026-01-15 12:00:00+00',
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listing_media.sort is distinct from excluded.sort;

insert into public.listing_media (
  id, listing_id, storage_path, width, height, exif_stripped, sort, created_at, updated_at
) values (
  'e1000000-0000-4000-8000-000000000015'::uuid,
  'd1000000-0000-4000-8000-000000000015'::uuid,
  'sample/d1000000-0000-4000-8000-000000000015.svg',
  640,
  480,
  true,
  0,
  timestamptz '2026-01-15 12:00:00+00',
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listing_media.sort is distinct from excluded.sort;

insert into public.listing_media (
  id, listing_id, storage_path, width, height, exif_stripped, sort, created_at, updated_at
) values (
  'e1000000-0000-4000-8000-000000000016'::uuid,
  'd1000000-0000-4000-8000-000000000016'::uuid,
  'sample/d1000000-0000-4000-8000-000000000016.svg',
  640,
  480,
  true,
  0,
  timestamptz '2026-01-15 12:00:00+00',
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listing_media.sort is distinct from excluded.sort;

insert into public.listing_media (
  id, listing_id, storage_path, width, height, exif_stripped, sort, created_at, updated_at
) values (
  'e1000000-0000-4000-8000-000000000017'::uuid,
  'd1000000-0000-4000-8000-000000000017'::uuid,
  'sample/d1000000-0000-4000-8000-000000000017.svg',
  640,
  480,
  true,
  0,
  timestamptz '2026-01-15 12:00:00+00',
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listing_media.sort is distinct from excluded.sort;

insert into public.listing_media (
  id, listing_id, storage_path, width, height, exif_stripped, sort, created_at, updated_at
) values (
  'e1000000-0000-4000-8000-000000000018'::uuid,
  'd1000000-0000-4000-8000-000000000018'::uuid,
  'sample/d1000000-0000-4000-8000-000000000018.svg',
  640,
  480,
  true,
  0,
  timestamptz '2026-01-15 12:00:00+00',
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listing_media.sort is distinct from excluded.sort;

insert into public.listing_media (
  id, listing_id, storage_path, width, height, exif_stripped, sort, created_at, updated_at
) values (
  'e1000000-0000-4000-8000-000000000019'::uuid,
  'd1000000-0000-4000-8000-000000000019'::uuid,
  'sample/d1000000-0000-4000-8000-000000000019.svg',
  640,
  480,
  true,
  0,
  timestamptz '2026-01-15 12:00:00+00',
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listing_media.sort is distinct from excluded.sort;

insert into public.listing_media (
  id, listing_id, storage_path, width, height, exif_stripped, sort, created_at, updated_at
) values (
  'e1000000-0000-4000-8000-00000000001a'::uuid,
  'd1000000-0000-4000-8000-00000000001a'::uuid,
  'sample/d1000000-0000-4000-8000-00000000001a.svg',
  640,
  480,
  true,
  0,
  timestamptz '2026-01-15 12:00:00+00',
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listing_media.sort is distinct from excluded.sort;

insert into public.listing_media (
  id, listing_id, storage_path, width, height, exif_stripped, sort, created_at, updated_at
) values (
  'e1000000-0000-4000-8000-00000000001b'::uuid,
  'd1000000-0000-4000-8000-00000000001b'::uuid,
  'sample/d1000000-0000-4000-8000-00000000001b.svg',
  640,
  480,
  true,
  0,
  timestamptz '2026-01-15 12:00:00+00',
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listing_media.sort is distinct from excluded.sort;

insert into public.listing_product_safety (
  listing_id, manufacturer_name, manufacturer_address, manufacturer_contact, manufacturer_in_eu,
  eu_responsible_name, eu_responsible_address, eu_responsible_contact,
  product_identifier, safety_warnings, weee_registration, lucid_number, updated_at
) values (
  'd1000000-0000-4000-8000-000000000002'::uuid,
  'Nähwerk',
  'Nebelsteig 2, Nebelstadt',
  'Nähwerk Kundendienst, Nebelstadt',
  true,
  null,
  null,
  null,
  'SN-2',
  'Nicht ohne Schutzzaun betreiben.',
  null,
  null,
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listing_product_safety.safety_warnings is distinct from excluded.safety_warnings;

insert into public.listing_product_safety (
  listing_id, manufacturer_name, manufacturer_address, manufacturer_contact, manufacturer_in_eu,
  eu_responsible_name, eu_responsible_address, eu_responsible_contact,
  product_identifier, safety_warnings, weee_registration, lucid_number, updated_at
) values (
  'd1000000-0000-4000-8000-000000000004'::uuid,
  'Atelier Lumenkamm',
  'Kieskai 2, Kieshafen',
  'Atelier Lumenkamm Kundendienst, Kieshafen',
  true,
  null,
  null,
  null,
  'KAT-4',
  'Nicht ohne Schutzzaun betreiben.',
  null,
  null,
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listing_product_safety.safety_warnings is distinct from excluded.safety_warnings;

insert into public.listing_product_safety (
  listing_id, manufacturer_name, manufacturer_address, manufacturer_contact, manufacturer_in_eu,
  eu_responsible_name, eu_responsible_address, eu_responsible_contact,
  product_identifier, safety_warnings, weee_registration, lucid_number, updated_at
) values (
  'd1000000-0000-4000-8000-000000000006'::uuid,
  'Binsenkontor',
  'Binsensteg 11, Binsenfeld',
  'Binsenkontor Kundendienst, Binsenfeld',
  true,
  null,
  null,
  null,
  'KAT-6',
  'Nicht ohne Schutzzaun betreiben.',
  null,
  null,
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listing_product_safety.safety_warnings is distinct from excluded.safety_warnings;

insert into public.listing_product_safety (
  listing_id, manufacturer_name, manufacturer_address, manufacturer_contact, manufacturer_in_eu,
  eu_responsible_name, eu_responsible_address, eu_responsible_contact,
  product_identifier, safety_warnings, weee_registration, lucid_number, updated_at
) values (
  'd1000000-0000-4000-8000-000000000007'::uuid,
  'Kiesfeder Handel',
  'Federsteg 7, Federholm',
  'Kiesfeder Handel Kundendienst, Federholm',
  true,
  null,
  null,
  null,
  'KAT-7',
  'Nicht ohne Schutzzaun betreiben.',
  null,
  null,
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listing_product_safety.safety_warnings is distinct from excluded.safety_warnings;

insert into public.listing_product_safety (
  listing_id, manufacturer_name, manufacturer_address, manufacturer_contact, manufacturer_in_eu,
  eu_responsible_name, eu_responsible_address, eu_responsible_contact,
  product_identifier, safety_warnings, weee_registration, lucid_number, updated_at
) values (
  'd1000000-0000-4000-8000-000000000008'::uuid,
  'Federhain Depot',
  'Ortsteg 9, Ortwinkel',
  'Federhain Depot Kundendienst, Ortwinkel',
  true,
  null,
  null,
  null,
  'KAT-8',
  'Nicht ohne Schutzzaun betreiben.',
  null,
  null,
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listing_product_safety.safety_warnings is distinct from excluded.safety_warnings;

insert into public.listing_product_safety (
  listing_id, manufacturer_name, manufacturer_address, manufacturer_contact, manufacturer_in_eu,
  eu_responsible_name, eu_responsible_address, eu_responsible_contact,
  product_identifier, safety_warnings, weee_registration, lucid_number, updated_at
) values (
  'd1000000-0000-4000-8000-00000000000e'::uuid,
  'Studio Klammergut',
  'Klammersteg 5, Klammerfeld',
  'Studio Klammergut Kundendienst, Klammerfeld',
  true,
  null,
  null,
  null,
  'KAT-14',
  'Nicht ohne Schutzzaun betreiben.',
  null,
  null,
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listing_product_safety.safety_warnings is distinct from excluded.safety_warnings;

insert into public.listing_product_safety (
  listing_id, manufacturer_name, manufacturer_address, manufacturer_contact, manufacturer_in_eu,
  eu_responsible_name, eu_responsible_address, eu_responsible_contact,
  product_identifier, safety_warnings, weee_registration, lucid_number, updated_at
) values (
  'd1000000-0000-4000-8000-000000000010'::uuid,
  'Atelier Lumenkamm',
  'Kieskai 2, Kieshafen',
  'Atelier Lumenkamm Kundendienst, Kieshafen',
  true,
  null,
  null,
  null,
  'KAT-16',
  'Nicht ohne Schutzzaun betreiben.',
  null,
  null,
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listing_product_safety.safety_warnings is distinct from excluded.safety_warnings;

insert into public.listing_product_safety (
  listing_id, manufacturer_name, manufacturer_address, manufacturer_contact, manufacturer_in_eu,
  eu_responsible_name, eu_responsible_address, eu_responsible_contact,
  product_identifier, safety_warnings, weee_registration, lucid_number, updated_at
) values (
  'd1000000-0000-4000-8000-000000000011'::uuid,
  'Studio Klammergut',
  'Klammersteg 5, Klammerfeld',
  'Studio Klammergut Kundendienst, Klammerfeld',
  true,
  null,
  null,
  null,
  'KAT-17',
  'Nicht ohne Schutzzaun betreiben.',
  null,
  null,
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listing_product_safety.safety_warnings is distinct from excluded.safety_warnings;

insert into public.listing_product_safety (
  listing_id, manufacturer_name, manufacturer_address, manufacturer_contact, manufacturer_in_eu,
  eu_responsible_name, eu_responsible_address, eu_responsible_contact,
  product_identifier, safety_warnings, weee_registration, lucid_number, updated_at
) values (
  'd1000000-0000-4000-8000-000000000012'::uuid,
  'Kontor Silbernaht',
  'Silbersteg 4, Silberfurt',
  'Kontor Silbernaht Kundendienst, Silberfurt',
  true,
  null,
  null,
  null,
  'KAT-18',
  'Nicht ohne Schutzzaun betreiben.',
  null,
  null,
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listing_product_safety.safety_warnings is distinct from excluded.safety_warnings;

insert into public.listing_product_safety (
  listing_id, manufacturer_name, manufacturer_address, manufacturer_contact, manufacturer_in_eu,
  eu_responsible_name, eu_responsible_address, eu_responsible_contact,
  product_identifier, safety_warnings, weee_registration, lucid_number, updated_at
) values (
  'd1000000-0000-4000-8000-000000000014'::uuid,
  'Federhain Depot',
  'Ortsteg 9, Ortwinkel',
  'Federhain Depot Kundendienst, Ortwinkel',
  true,
  null,
  null,
  null,
  'KAT-20',
  'Nicht ohne Schutzzaun betreiben.',
  null,
  null,
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listing_product_safety.safety_warnings is distinct from excluded.safety_warnings;

insert into public.listing_product_safety (
  listing_id, manufacturer_name, manufacturer_address, manufacturer_contact, manufacturer_in_eu,
  eu_responsible_name, eu_responsible_address, eu_responsible_contact,
  product_identifier, safety_warnings, weee_registration, lucid_number, updated_at
) values (
  'd1000000-0000-4000-8000-000000000017'::uuid,
  'Kiesfeder Handel',
  'Federsteg 7, Federholm',
  'Kiesfeder Handel Kundendienst, Federholm',
  true,
  null,
  null,
  null,
  'KAT-23',
  'Nicht ohne Schutzzaun betreiben.',
  null,
  null,
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listing_product_safety.safety_warnings is distinct from excluded.safety_warnings;

insert into public.listing_product_safety (
  listing_id, manufacturer_name, manufacturer_address, manufacturer_contact, manufacturer_in_eu,
  eu_responsible_name, eu_responsible_address, eu_responsible_contact,
  product_identifier, safety_warnings, weee_registration, lucid_number, updated_at
) values (
  'd1000000-0000-4000-8000-000000000018'::uuid,
  'Binsenkontor',
  'Binsensteg 11, Binsenfeld',
  'Binsenkontor Kundendienst, Binsenfeld',
  true,
  null,
  null,
  null,
  'KAT-24',
  'Nicht ohne Schutzzaun betreiben.',
  null,
  null,
  timestamptz '2026-01-15 12:00:00+00'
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
   or public.listing_product_safety.safety_warnings is distinct from excluded.safety_warnings;

commit;
