CREATE TABLE "analytics_daily" (
	"day" date NOT NULL,
	"dimension" text NOT NULL,
	"value" text NOT NULL,
	"pageviews" integer DEFAULT 0 NOT NULL,
	"visitors" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "analytics_daily_day_dimension_value_pk" PRIMARY KEY("day","dimension","value"),
	CONSTRAINT "analytics_daily_dimension_known" CHECK ("analytics_daily"."dimension" in ('total', 'path', 'referrer_host', 'utm_source', 'utm_medium', 'utm_campaign', 'country', 'device', 'locale', 'search_term')),
	CONSTRAINT "analytics_daily_pageviews_nonnegative" CHECK ("analytics_daily"."pageviews" >= 0),
	CONSTRAINT "analytics_daily_visitors_nonnegative" CHECK ("analytics_daily"."visitors" >= 0)
);
--> statement-breakpoint
ALTER TABLE "analytics_daily" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "analytics_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"day" date NOT NULL,
	"ts" timestamp with time zone DEFAULT now() NOT NULL,
	"visitor_hash" text NOT NULL,
	"event" text NOT NULL,
	"path" text NOT NULL,
	"referrer_host" text,
	"utm_source" text,
	"utm_medium" text,
	"utm_campaign" text,
	"country" text,
	"device" text NOT NULL,
	"locale" text,
	"search_term" text,
	CONSTRAINT "analytics_events_event_known" CHECK ("analytics_events"."event" in ('pageview', 'search', 'waitlist_view', 'waitlist_submit', 'waitlist_confirmed', 'listing_view', 'listing_create_start', 'listing_published')),
	CONSTRAINT "analytics_events_visitor_hash_not_empty" CHECK (char_length(btrim("analytics_events"."visitor_hash")) > 0),
	CONSTRAINT "analytics_events_path_not_empty" CHECK (char_length(btrim("analytics_events"."path")) > 0),
	CONSTRAINT "analytics_events_country_iso2" CHECK ("analytics_events"."country" is null or "analytics_events"."country" ~ '^[A-Z]{2}$'),
	CONSTRAINT "analytics_events_device_known" CHECK ("analytics_events"."device" in ('mobile', 'tablet', 'desktop', 'unknown')),
	CONSTRAINT "analytics_events_search_term_length" CHECK ("analytics_events"."search_term" is null or char_length("analytics_events"."search_term") <= 50)
);
--> statement-breakpoint
ALTER TABLE "analytics_events" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "analytics_funnel_daily" (
	"day" date NOT NULL,
	"funnel" text NOT NULL,
	"step" text NOT NULL,
	"visitors" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "analytics_funnel_daily_day_funnel_step_pk" PRIMARY KEY("day","funnel","step"),
	CONSTRAINT "analytics_funnel_daily_funnel_known" CHECK ("analytics_funnel_daily"."funnel" in ('waitlist', 'listing')),
	CONSTRAINT "analytics_funnel_daily_step_known" CHECK (("analytics_funnel_daily"."funnel" = 'waitlist' and "analytics_funnel_daily"."step" in ('waitlist_view', 'waitlist_submit', 'waitlist_confirmed')) or ("analytics_funnel_daily"."funnel" = 'listing' and "analytics_funnel_daily"."step" in ('listing_view', 'listing_create_start', 'listing_published'))),
	CONSTRAINT "analytics_funnel_daily_visitors_nonnegative" CHECK ("analytics_funnel_daily"."visitors" >= 0)
);
--> statement-breakpoint
ALTER TABLE "analytics_funnel_daily" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "analytics_salt" (
	"day" date PRIMARY KEY NOT NULL,
	"salt" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "analytics_salt_not_empty" CHECK (char_length(btrim("analytics_salt"."salt")) > 0)
);
--> statement-breakpoint
ALTER TABLE "analytics_salt" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE INDEX "analytics_events_day_visitor_hash_idx" ON "analytics_events" USING btree ("day","visitor_hash");--> statement-breakpoint
CREATE INDEX "analytics_events_day_idx" ON "analytics_events" USING btree ("day");--> statement-breakpoint
CREATE INDEX "analytics_events_ts_idx" ON "analytics_events" USING btree ("ts");--> statement-breakpoint
comment on table public.analytics_salt is
  'Tages-Salt für den Besucher-Hash. Kein Client-Zugriff. rotate_analytics_salt() legt ihn an und löscht ältere Tage.';
comment on table public.analytics_events is
  'Rohereignisse, höchstens 48 Stunden. Keine IP, keine E-Mail. visitor_hash entsteht serverseitig. Kein Client-Zugriff.';
comment on table public.analytics_daily is
  'Tages-Summen, 24 Monate. Lesen nur mit is_admin(). pageviews zählt pageview, bei search_term die Suche.';
comment on table public.analytics_funnel_daily is
  'Tages-Funnels Warteliste und Inserat, 24 Monate. Lesen nur mit is_admin().';
--> statement-breakpoint
-- pgcrypto und gen_random_bytes gibt es in PGlite nicht. Auf Supabase liegt
-- die Extension im Schema extensions. Zwei UUIDs als bytea sind 32 Byte und
-- in beiden Umgebungen über pg_catalog erreichbar, auch bei search_path = ''.
create or replace function public.rotate_analytics_salt(p_day date default current_date)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  fresh text;
  stored text;
begin
  if p_day is null then
    raise exception 'p_day must not be null'
      using errcode = '23502';
  end if;

  fresh := pg_catalog.encode(
    pg_catalog.uuid_send(pg_catalog.gen_random_uuid())
      || pg_catalog.uuid_send(pg_catalog.gen_random_uuid()),
    'hex'
  );

  insert into public.analytics_salt (day, salt)
  values (p_day, fresh)
  on conflict (day) do nothing;

  select public.analytics_salt.salt
  into stored
  from public.analytics_salt
  where public.analytics_salt.day = p_day;

  if stored is null then
    raise exception 'analytics salt for % was not stored', p_day
      using errcode = '55000';
  end if;

  delete from public.analytics_salt
  where public.analytics_salt.day < p_day;

  return stored;
end;
$$;
--> statement-breakpoint
-- false, wenn der Hash an diesem Tag schon 300 Ereignisse hat. Sonst true.
-- search_term: trim, klein, Leerzeichen zusammenfassen, höchstens 50 Zeichen.
-- Begriffe mit @ oder mindestens 5 Ziffern werden zu null, das Ereignis bleibt.
create or replace function public.record_analytics_event(
  p_visitor_hash text,
  p_event text,
  p_path text,
  p_referrer_host text default null,
  p_utm_source text default null,
  p_utm_medium text default null,
  p_utm_campaign text default null,
  p_country text default null,
  p_device text default 'unknown',
  p_locale text default null,
  p_search_term text default null
) returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_day date := current_date;
  v_hash text;
  v_count integer;
  v_term text;
  v_country text;
  v_path text;
  v_device text;
begin
  v_hash := btrim(p_visitor_hash);
  if v_hash is null or char_length(v_hash) = 0 then
    raise exception 'visitor_hash must not be empty'
      using errcode = '23514';
  end if;

  v_path := btrim(p_path);
  if v_path is null or char_length(v_path) = 0 then
    raise exception 'path must not be empty'
      using errcode = '23514';
  end if;

  select count(*)::integer
  into v_count
  from public.analytics_events
  where public.analytics_events.day = v_day
    and public.analytics_events.visitor_hash = v_hash;

  if v_count >= 300 then
    return false;
  end if;

  v_term := nullif(
    regexp_replace(lower(btrim(p_search_term)), '[[:space:]]+', ' ', 'g'),
    ''
  );
  if v_term is not null
     and (
       position('@' in v_term) > 0
       or char_length(regexp_replace(v_term, '[^0-9]', '', 'g')) >= 5
     )
  then
    v_term := null;
  elsif v_term is not null then
    v_term := left(v_term, 50);
  end if;

  v_country := nullif(upper(btrim(p_country)), '');
  if v_country is not null and v_country !~ '^[A-Z]{2}$' then
    v_country := null;
  end if;

  v_device := coalesce(nullif(btrim(p_device), ''), 'unknown');

  insert into public.analytics_events (
    day,
    visitor_hash,
    event,
    path,
    referrer_host,
    utm_source,
    utm_medium,
    utm_campaign,
    country,
    device,
    locale,
    search_term
  ) values (
    v_day,
    v_hash,
    p_event,
    v_path,
    nullif(btrim(p_referrer_host), ''),
    nullif(btrim(p_utm_source), ''),
    nullif(btrim(p_utm_medium), ''),
    nullif(btrim(p_utm_campaign), ''),
    v_country,
    v_device,
    nullif(btrim(p_locale), ''),
    v_term
  );

  return true;
end;
$$;
--> statement-breakpoint
-- Ersetzt die Summen und Funnels von p_day. Ein zweiter Aufruf mit denselben
-- Rohdaten schreibt dieselben Zeilen. Suchbegriffe erst ab 2 Treffern.
create or replace function public.aggregate_analytics(p_day date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_day is null then
    raise exception 'p_day must not be null'
      using errcode = '23502';
  end if;

  delete from public.analytics_daily
  where public.analytics_daily.day = p_day;
  delete from public.analytics_funnel_daily
  where public.analytics_funnel_daily.day = p_day;

  insert into public.analytics_daily (day, dimension, value, pageviews, visitors)
  select
    p_day,
    dim.name,
    dim.val,
    count(*)::integer,
    count(distinct e.visitor_hash)::integer
  from public.analytics_events as e
  cross join lateral (
    values
      ('total'::text, 'all'::text),
      ('path'::text, e.path),
      ('referrer_host'::text, e.referrer_host),
      ('utm_source'::text, e.utm_source),
      ('utm_medium'::text, e.utm_medium),
      ('utm_campaign'::text, e.utm_campaign),
      ('country'::text, e.country),
      ('device'::text, e.device),
      ('locale'::text, e.locale)
  ) as dim(name, val)
  where e.day = p_day
    and e.event = 'pageview'
    and dim.val is not null
    and char_length(btrim(dim.val)) > 0
  group by dim.name, dim.val;

  insert into public.analytics_daily (day, dimension, value, pageviews, visitors)
  select
    p_day,
    'search_term',
    e.search_term,
    count(*)::integer,
    count(distinct e.visitor_hash)::integer
  from public.analytics_events as e
  where e.day = p_day
    and e.event = 'search'
    and e.search_term is not null
    and char_length(btrim(e.search_term)) > 0
  group by e.search_term
  having count(*) >= 2;

  insert into public.analytics_funnel_daily (day, funnel, step, visitors)
  select
    p_day,
    'waitlist',
    e.event,
    count(distinct e.visitor_hash)::integer
  from public.analytics_events as e
  where e.day = p_day
    and e.event in ('waitlist_view', 'waitlist_submit', 'waitlist_confirmed')
  group by e.event;

  insert into public.analytics_funnel_daily (day, funnel, step, visitors)
  select
    p_day,
    'listing',
    e.event,
    count(distinct e.visitor_hash)::integer
  from public.analytics_events as e
  where e.day = p_day
    and e.event in ('listing_view', 'listing_create_start', 'listing_published')
  group by e.event;
end;
$$;
--> statement-breakpoint
-- Rohdaten älter als 48 Stunden, Salts vor heute, Summen und Funnels
-- älter als 24 Monate. Jüngere Zeilen bleiben.
create or replace function public.purge_analytics()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_events integer;
  v_salts integer;
  v_daily integer;
  v_funnels integer;
begin
  delete from public.analytics_events
  where public.analytics_events.ts < now() - interval '48 hours';
  get diagnostics v_events = row_count;

  delete from public.analytics_salt
  where public.analytics_salt.day < current_date;
  get diagnostics v_salts = row_count;

  delete from public.analytics_daily
  where public.analytics_daily.day < (current_date - interval '24 months')::date;
  get diagnostics v_daily = row_count;

  delete from public.analytics_funnel_daily
  where public.analytics_funnel_daily.day < (current_date - interval '24 months')::date;
  get diagnostics v_funnels = row_count;

  return pg_catalog.jsonb_build_object(
    'events', v_events,
    'salts', v_salts,
    'daily', v_daily,
    'funnels', v_funnels
  );
end;
$$;
--> statement-breakpoint
comment on function public.rotate_analytics_salt(date) is
  'Legt den Salt für p_day an, falls er fehlt, löscht Salts mit day < p_day und gibt den Salt von p_day zurück.';
comment on function public.record_analytics_event(text, text, text, text, text, text, text, text, text, text, text) is
  'Speichert ein Ereignis. false, wenn der Hash an diesem Tag schon 300 Ereignisse hat. Normalisiert search_term.';
comment on function public.aggregate_analytics(date) is
  'Berechnet analytics_daily und analytics_funnel_daily für p_day neu. Suchbegriffe erst ab 2 Treffern.';
comment on function public.purge_analytics() is
  'Löscht Rohdaten älter als 48 Stunden, Salts vor heute und Summen älter als 24 Monate. Gibt die Anzahlen als jsonb zurück.';
--> statement-breakpoint
revoke all on table public.analytics_salt from public, anon, authenticated;
revoke all on table public.analytics_events from public, anon, authenticated;
revoke all on table public.analytics_daily from public, anon, authenticated;
revoke all on table public.analytics_funnel_daily from public, anon, authenticated;
revoke all on function public.rotate_analytics_salt(date) from public, anon, authenticated;
revoke all on function public.record_analytics_event(text, text, text, text, text, text, text, text, text, text, text) from public, anon, authenticated;
revoke all on function public.aggregate_analytics(date) from public, anon, authenticated;
revoke all on function public.purge_analytics() from public, anon, authenticated;
--> statement-breakpoint
grant select on table public.analytics_daily to authenticated;
grant select on table public.analytics_funnel_daily to authenticated;
--> statement-breakpoint
-- service_role gibt es auf Supabase, auf nacktem Postgres nicht.
-- Tabellen: lesen und schreiben. Clients nicht, auch Admins nicht auf Salt und Rohdaten.
-- Funktionen: nur ausführen. Der Deckel sitzt in record_analytics_event.
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    execute 'revoke all on table public.analytics_salt from service_role';
    execute 'grant select, insert, update, delete on table public.analytics_salt to service_role';
    execute 'revoke all on table public.analytics_events from service_role';
    execute 'grant select, insert, update, delete on table public.analytics_events to service_role';
    execute 'revoke all on table public.analytics_daily from service_role';
    execute 'grant select, insert, update, delete on table public.analytics_daily to service_role';
    execute 'revoke all on table public.analytics_funnel_daily from service_role';
    execute 'grant select, insert, update, delete on table public.analytics_funnel_daily to service_role';
    execute 'grant execute on function public.rotate_analytics_salt(date) to service_role';
    execute 'grant execute on function public.record_analytics_event(text, text, text, text, text, text, text, text, text, text, text) to service_role';
    execute 'grant execute on function public.aggregate_analytics(date) to service_role';
    execute 'grant execute on function public.purge_analytics() to service_role';
  end if;
end
$$;
--> statement-breakpoint
create policy analytics_daily_select
  on public.analytics_daily
  for select
  to authenticated
  using (public.is_admin());
--> statement-breakpoint
create policy analytics_funnel_daily_select
  on public.analytics_funnel_daily
  for select
  to authenticated
  using (public.is_admin());