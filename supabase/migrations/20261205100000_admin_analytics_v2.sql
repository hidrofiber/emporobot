-- Profi-Analytics v2. Ergänzt Tages-Event-Summen, Suchqualität und Admin-RPCs.
-- Bestehende Tabellen, Zeilen und der Aufruf von aggregate_analytics(date) bleiben erhalten.

alter table public.analytics_events
  add column if not exists result_count integer;

alter table public.analytics_events
  drop constraint if exists analytics_events_result_count_nonnegative;

alter table public.analytics_events
  add constraint analytics_events_result_count_nonnegative
  check (result_count is null or result_count >= 0);

alter table public.analytics_events
  drop constraint if exists analytics_events_event_known;

alter table public.analytics_events
  add constraint analytics_events_event_known
  check (event in (
    'pageview',
    'search',
    'waitlist_view',
    'waitlist_submit',
    'waitlist_confirmed',
    'listing_view',
    'listing_create_start',
    'listing_published',
    'inquiry_submit',
    'zero_result_search'
  ));

alter table public.analytics_daily
  drop constraint if exists analytics_daily_dimension_known;

alter table public.analytics_daily
  add constraint analytics_daily_dimension_known
  check (dimension in (
    'total',
    'path',
    'referrer_host',
    'utm_source',
    'utm_medium',
    'utm_campaign',
    'utm_combo',
    'country',
    'device',
    'locale',
    'search_term'
  ));

alter table public.analytics_funnel_daily
  drop constraint if exists analytics_funnel_daily_funnel_known;

alter table public.analytics_funnel_daily
  add constraint analytics_funnel_daily_funnel_known
  check (funnel in ('waitlist', 'listing', 'inquiry'));

alter table public.analytics_funnel_daily
  drop constraint if exists analytics_funnel_daily_step_known;

alter table public.analytics_funnel_daily
  add constraint analytics_funnel_daily_step_known
  check (
    (funnel = 'waitlist' and step in ('waitlist_view', 'waitlist_submit', 'waitlist_confirmed'))
    or (funnel = 'listing' and step in ('listing_view', 'listing_create_start', 'listing_published'))
    or (funnel = 'inquiry' and step in ('listing_view', 'inquiry_submit'))
  );

create table if not exists public.analytics_event_daily (
  day date not null,
  event text not null,
  events integer not null default 0,
  visitors integer not null default 0,
  last_ts timestamp with time zone,
  constraint analytics_event_daily_pk primary key (day, event),
  constraint analytics_event_daily_event_known check (event in (
    'pageview',
    'search',
    'waitlist_view',
    'waitlist_submit',
    'waitlist_confirmed',
    'listing_view',
    'listing_create_start',
    'listing_published',
    'inquiry_submit',
    'zero_result_search'
  )),
  constraint analytics_event_daily_events_nonnegative check (events >= 0),
  constraint analytics_event_daily_visitors_nonnegative check (visitors >= 0)
);

create table if not exists public.analytics_search_daily (
  day date not null,
  term text not null,
  searches integer not null default 0,
  visitors integer not null default 0,
  result_sum integer not null default 0,
  measured integer not null default 0,
  zero_searches integer not null default 0,
  constraint analytics_search_daily_pk primary key (day, term),
  constraint analytics_search_daily_term_not_empty check (char_length(btrim(term)) > 0),
  constraint analytics_search_daily_searches_nonnegative check (searches >= 0),
  constraint analytics_search_daily_visitors_nonnegative check (visitors >= 0),
  constraint analytics_search_daily_result_sum_nonnegative check (result_sum >= 0),
  constraint analytics_search_daily_measured_nonnegative check (measured >= 0),
  constraint analytics_search_daily_zero_nonnegative check (zero_searches >= 0)
);

create table if not exists public.analytics_event_path_daily (
  day date not null,
  event text not null,
  path text not null,
  events integer not null default 0,
  visitors integer not null default 0,
  constraint analytics_event_path_daily_pk primary key (day, event, path),
  constraint analytics_event_path_daily_event_known check (event in ('listing_view', 'inquiry_submit')),
  constraint analytics_event_path_daily_path_not_empty check (char_length(btrim(path)) > 0),
  constraint analytics_event_path_daily_events_nonnegative check (events >= 0),
  constraint analytics_event_path_daily_visitors_nonnegative check (visitors >= 0)
);

create index if not exists analytics_event_daily_event_day_idx
  on public.analytics_event_daily (event, day);

create index if not exists analytics_search_daily_term_idx
  on public.analytics_search_daily (term);

create index if not exists analytics_event_path_daily_event_path_idx
  on public.analytics_event_path_daily (event, path);

comment on table public.analytics_event_daily is
  'Tages-Summen je Event, 24 Monate. Lesen nur mit is_admin(). Keine Rohzeile, kein Hash.';
comment on table public.analytics_search_daily is
  'Suchbegriffe ab 2 Vorkommen am Tag, inklusive Treffersumme. Lesen nur mit is_admin().';
comment on table public.analytics_event_path_daily is
  'listing_view und inquiry_submit je Pfad und Tag. Lesen nur mit is_admin().';
comment on column public.analytics_events.result_count is
  'Trefferzahl nur bei search und zero_result_search. Kein Personenbezug.';

alter table public.analytics_event_daily enable row level security;
alter table public.analytics_search_daily enable row level security;
alter table public.analytics_event_path_daily enable row level security;

-- Dieselbe Signatur plus optionales result_count. Der bisherige 11-Argument-Aufruf bleibt gültig.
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
  p_search_term text default null,
  p_result_count integer default null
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
  v_results integer;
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

  v_results := p_result_count;
  if v_results is not null and (v_results < 0 or v_results > 1000000) then
    v_results := null;
  end if;
  if p_event not in ('search', 'zero_result_search') then
    v_results := null;
  end if;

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
    search_term,
    result_count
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
    v_term,
    v_results
  );

  return true;
end;
$$;

drop function if exists public.record_analytics_event(text, text, text, text, text, text, text, text, text, text, text);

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
  delete from public.analytics_event_daily
  where public.analytics_event_daily.day = p_day;
  delete from public.analytics_search_daily
  where public.analytics_search_daily.day = p_day;
  delete from public.analytics_event_path_daily
  where public.analytics_event_path_daily.day = p_day;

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
      ('referrer_host'::text, coalesce(nullif(btrim(e.referrer_host), ''), '(direct)')),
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
    'utm_combo',
    concat_ws(
      E'\x1f',
      coalesce(nullif(btrim(e.utm_source), ''), '(none)'),
      coalesce(nullif(btrim(e.utm_medium), ''), '(none)'),
      coalesce(nullif(btrim(e.utm_campaign), ''), '(none)')
    ),
    count(*)::integer,
    count(distinct e.visitor_hash)::integer
  from public.analytics_events as e
  where e.day = p_day
    and e.event = 'pageview'
    and (
      nullif(btrim(e.utm_source), '') is not null
      or nullif(btrim(e.utm_medium), '') is not null
      or nullif(btrim(e.utm_campaign), '') is not null
    )
  group by 3;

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

  insert into public.analytics_event_daily (day, event, events, visitors, last_ts)
  select
    p_day,
    e.event,
    count(*)::integer,
    count(distinct e.visitor_hash)::integer,
    max(e.ts)
  from public.analytics_events as e
  where e.day = p_day
  group by e.event;

  insert into public.analytics_search_daily (
    day, term, searches, visitors, result_sum, measured, zero_searches
  )
  select
    p_day,
    e.search_term,
    count(*)::integer,
    count(distinct e.visitor_hash)::integer,
    coalesce(sum(e.result_count) filter (where e.result_count is not null), 0)::integer,
    count(e.result_count)::integer,
    count(*) filter (where e.result_count = 0)::integer
  from public.analytics_events as e
  where e.day = p_day
    and e.event = 'search'
    and e.search_term is not null
    and char_length(btrim(e.search_term)) > 0
  group by e.search_term
  having count(*) >= 2;

  insert into public.analytics_event_path_daily (day, event, path, events, visitors)
  select
    p_day,
    e.event,
    e.path,
    count(*)::integer,
    count(distinct e.visitor_hash)::integer
  from public.analytics_events as e
  where e.day = p_day
    and e.event in ('listing_view', 'inquiry_submit')
  group by e.event, e.path;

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

  insert into public.analytics_funnel_daily (day, funnel, step, visitors)
  select
    p_day,
    'inquiry',
    e.event,
    count(distinct e.visitor_hash)::integer
  from public.analytics_events as e
  where e.day = p_day
    and e.event in ('listing_view', 'inquiry_submit')
  group by e.event;
end;
$$;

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

  delete from public.analytics_event_daily
  where public.analytics_event_daily.day < (current_date - interval '24 months')::date;

  delete from public.analytics_search_daily
  where public.analytics_search_daily.day < (current_date - interval '24 months')::date;

  delete from public.analytics_event_path_daily
  where public.analytics_event_path_daily.day < (current_date - interval '24 months')::date;

  return pg_catalog.jsonb_build_object(
    'events', v_events,
    'salts', v_salts,
    'daily', v_daily,
    'funnels', v_funnels
  );
end;
$$;

create or replace function public.admin_analytics_live()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_5 integer;
  v_15 integer;
  v_last jsonb;
begin
  if not public.is_admin() then
    raise exception 'admin analytics access denied'
      using errcode = '42501';
  end if;

  select pg_catalog.count(distinct public.analytics_events.visitor_hash)::integer
  into v_5
  from public.analytics_events
  where public.analytics_events.ts >= pg_catalog.now() - interval '5 minutes';

  select pg_catalog.count(distinct public.analytics_events.visitor_hash)::integer
  into v_15
  from public.analytics_events
  where public.analytics_events.ts >= pg_catalog.now() - interval '15 minutes';

  select coalesce(pg_catalog.jsonb_object_agg(event, last_ts), '{}'::jsonb)
  into v_last
  from (
    select event, pg_catalog.max(seen) as last_ts
    from (
      select public.analytics_events.event, pg_catalog.max(public.analytics_events.ts) as seen
      from public.analytics_events
      group by public.analytics_events.event
      union all
      select public.analytics_event_daily.event, pg_catalog.max(public.analytics_event_daily.last_ts) as seen
      from public.analytics_event_daily
      where public.analytics_event_daily.last_ts is not null
      group by public.analytics_event_daily.event
    ) as seen_rows
    group by event
  ) as folded;

  return pg_catalog.jsonb_build_object(
    'active_5min', coalesce(v_5, 0),
    'active_15min', coalesce(v_15, 0),
    'as_of', pg_catalog.now(),
    'last_seen', coalesce(v_last, '{}'::jsonb)
  );
end;
$$;

create or replace function public.admin_analytics_refresh()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_events integer;
  v_visitors integer;
begin
  if not public.is_admin() then
    raise exception 'admin analytics access denied'
      using errcode = '42501';
  end if;

  perform public.aggregate_analytics(current_date);

  select pg_catalog.count(*)::integer, pg_catalog.count(distinct public.analytics_events.visitor_hash)::integer
  into v_events, v_visitors
  from public.analytics_events
  where public.analytics_events.day = current_date;

  return pg_catalog.jsonb_build_object(
    'day', current_date,
    'aggregated', true,
    'events_today', coalesce(v_events, 0),
    'visitors_today', coalesce(v_visitors, 0)
  );
end;
$$;

comment on function public.record_analytics_event(text, text, text, text, text, text, text, text, text, text, text, integer) is
  'Speichert ein Ereignis. false beim Tagesdeckel von 300. result_count nur für search und zero_result_search.';
comment on function public.aggregate_analytics(date) is
  'Berechnet Tages-Summen, Event-Summen, Suchqualität und Funnels für p_day neu. Suchbegriffe erst ab 2 Treffern.';
comment on function public.purge_analytics() is
  'Löscht Rohdaten älter als 48 Stunden, Salts vor heute und Summen älter als 24 Monate.';
comment on function public.admin_analytics_live() is
  '5- und 15-Minuten-Besucher plus letzter Eingang je Event. Nur für Admins. Keine Rohzeile, kein Hash.';
comment on function public.admin_analytics_refresh() is
  'Rechnet den aktuellen Tag sofort neu und gibt nur Summen zurück. Nur für Admins.';

revoke all on function public.record_analytics_event(text, text, text, text, text, text, text, text, text, text, text, integer) from public, anon, authenticated;
revoke all on function public.admin_analytics_live() from public, anon;
revoke all on function public.admin_analytics_refresh() from public, anon;

grant execute on function public.admin_analytics_live() to authenticated;
grant execute on function public.admin_analytics_refresh() to authenticated;

revoke all on table public.analytics_event_daily from public, anon, authenticated;
revoke all on table public.analytics_search_daily from public, anon, authenticated;
revoke all on table public.analytics_event_path_daily from public, anon, authenticated;

grant select on table public.analytics_event_daily to authenticated;
grant select on table public.analytics_search_daily to authenticated;
grant select on table public.analytics_event_path_daily to authenticated;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    execute 'grant execute on function public.record_analytics_event(text, text, text, text, text, text, text, text, text, text, text, integer) to service_role';
    execute 'revoke all on table public.analytics_event_daily from service_role';
    execute 'grant select, insert, update, delete on table public.analytics_event_daily to service_role';
    execute 'revoke all on table public.analytics_search_daily from service_role';
    execute 'grant select, insert, update, delete on table public.analytics_search_daily to service_role';
    execute 'revoke all on table public.analytics_event_path_daily from service_role';
    execute 'grant select, insert, update, delete on table public.analytics_event_path_daily to service_role';
  end if;
end
$$;

drop policy if exists analytics_event_daily_select on public.analytics_event_daily;
create policy analytics_event_daily_select
  on public.analytics_event_daily
  for select
  to authenticated
  using (public.is_admin());

drop policy if exists analytics_search_daily_select on public.analytics_search_daily;
create policy analytics_search_daily_select
  on public.analytics_search_daily
  for select
  to authenticated
  using (public.is_admin());

drop policy if exists analytics_event_path_daily_select on public.analytics_event_path_daily;
create policy analytics_event_path_daily_select
  on public.analytics_event_path_daily
  for select
  to authenticated
  using (public.is_admin());
