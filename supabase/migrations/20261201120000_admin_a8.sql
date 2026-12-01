-- A8: Warteliste, Inserate-Moderation, Konten, DSA-Meldungen.
-- Bestehende Migrationen bleiben unverändert. Schreiben läuft über
-- security-definer-Funktionen, die is_admin() (aal2) prüfen und in derselben
-- Transaktion admin_audit_log füllen. Keine Person, keine Adresse, keine User-ID.

create table public.account_states (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  status text not null default 'active',
  merchant_verified_at timestamptz,
  updated_at timestamptz not null default now(),
  constraint account_states_status_known check (status in ('active', 'restricted', 'suspended'))
);

alter table public.account_states enable row level security;

create table public.content_reports (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  listing_id uuid references public.listings (id) on delete set null,
  subject text not null,
  statement text not null,
  reporter_name text not null,
  reporter_email text not null,
  good_faith boolean not null default false,
  urgent boolean not null default false,
  status text not null default 'open',
  decision text,
  decision_reason text,
  decided_at timestamptz,
  constraint content_reports_subject_length check (char_length(btrim(subject)) between 1 and 200),
  constraint content_reports_statement_length check (char_length(btrim(statement)) between 1 and 4000),
  constraint content_reports_name_length check (char_length(btrim(reporter_name)) between 1 and 200),
  constraint content_reports_email_shape check (
    reporter_email = lower(reporter_email)
    and char_length(reporter_email) between 3 and 254
    and reporter_email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
  ),
  constraint content_reports_status_known check (status in ('open', 'review', 'closed'))
);

alter table public.content_reports enable row level security;

create index content_reports_status_idx on public.content_reports (status, created_at desc);
create index content_reports_listing_id_idx on public.content_reports (listing_id);

create table public.listing_reviews (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id) on delete cascade,
  reason text not null,
  status text not null default 'open',
  opened_at timestamptz not null default now(),
  decided_at timestamptz,
  decision_reason text,
  report_id uuid references public.content_reports (id) on delete set null,
  constraint listing_reviews_reason_known check (reason in ('merchant', 'new_customer', 'reported')),
  constraint listing_reviews_status_known check (status in ('open', 'approved', 'rejected'))
);

alter table public.listing_reviews enable row level security;

create unique index listing_reviews_one_open
  on public.listing_reviews (listing_id, reason)
  where status = 'open';

create index listing_reviews_status_idx on public.listing_reviews (status, opened_at desc);

create table public.admin_pending_actions (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid not null,
  action text not null,
  target_table text not null,
  target_id text,
  reason text not null,
  requested_at timestamptz not null default now(),
  confirm_after timestamptz not null,
  status text not null default 'pending',
  resolved_at timestamptz,
  constraint admin_pending_actions_action_known check (
    action in ('waitlist.export', 'profile.export', 'profile.delete')
  ),
  constraint admin_pending_actions_status_known check (status in ('pending', 'confirmed', 'withdrawn')),
  constraint admin_pending_actions_reason_length check (char_length(btrim(reason)) between 1 and 2000),
  constraint admin_pending_actions_target_table_length check (char_length(btrim(target_table)) > 0)
);

alter table public.admin_pending_actions enable row level security;

alter table public.admin_pending_actions
  add constraint admin_pending_actions_actor_id_fkey
  foreign key (actor_id) references auth.users (id) on delete cascade;

create index admin_pending_actions_actor_idx on public.admin_pending_actions (actor_id, status);

comment on table public.account_states is
  'Sperre, Einschränkung und Händler-Verifizierung. Clients lesen mit is_admin(). Schreiben nur die Admin-Funktionen.';
comment on table public.content_reports is
  'DSA-Notice nach Art. 16. Lesen nur is_admin(). Anlegen über submit_content_report(), Entscheiden über admin_decide_report().';
comment on table public.listing_reviews is
  'Warteschlange Händler, Neukunde, Gemeldet. Freigabe und Ablehnung nur über admin_decide_listing().';
comment on table public.admin_pending_actions is
  'Selbstbestätigung nach 24 Stunden für Export und Kontolöschung. Bestätigen vor confirm_after ist abgelehnt.';

-- Direktes Löschen ohne Protokoll entfällt. Ersatz: admin_delete_waitlist().
drop policy if exists waitlist_delete on public.waitlist;
revoke delete on table public.waitlist from authenticated;

revoke all on table public.account_states from public, anon, authenticated;
revoke all on table public.content_reports from public, anon, authenticated;
revoke all on table public.listing_reviews from public, anon, authenticated;
revoke all on table public.admin_pending_actions from public, anon, authenticated;

grant select on table public.account_states to authenticated;
grant select on table public.content_reports to authenticated;
grant select on table public.listing_reviews to authenticated;
grant select on table public.admin_pending_actions to authenticated;

create policy account_states_select
  on public.account_states
  for select
  to authenticated
  using (public.is_admin());

create policy content_reports_select
  on public.content_reports
  for select
  to authenticated
  using (public.is_admin());

create policy listing_reviews_select
  on public.listing_reviews
  for select
  to authenticated
  using (public.is_admin());

create policy admin_pending_actions_select
  on public.admin_pending_actions
  for select
  to authenticated
  using (public.is_admin());

-- Sicht für die Warteliste. security_invoker: die Policy von waitlist gilt.
-- doi_state leitet ab, ohne Token-Hashes auszugeben.
create view public.waitlist_signups
with (security_invoker = true, security_barrier = true) as
select
  id,
  email,
  locale,
  status,
  source,
  consent_at,
  confirmed_at,
  created_at,
  case
    when status = 'confirmed' then 'confirmed'
    when status = 'pending'
      and confirm_token_expires_at is not null
      and confirm_token_expires_at <= now()
      then 'expired'
    when status = 'pending' then 'pending'
    else 'pending'
  end as doi_state
from public.waitlist
where status <> 'unsubscribed';

comment on view public.waitlist_signups is
  'Warteliste ohne Token-Hashes. doi_state ist confirmed, pending oder expired. Unsubscribed bleibt aussen.';

revoke all on table public.waitlist_signups from public, anon, authenticated;
grant select on table public.waitlist_signups to authenticated;

create or replace function public.require_admin()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  actor uuid;
begin
  actor := auth.uid();
  if actor is null or coalesce(public.is_admin(), false) is distinct from true then
    raise exception 'admin required' using errcode = '42501';
  end if;
  return actor;
end;
$$;

create or replace function public.require_reason(p_reason text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  clean text;
begin
  clean := btrim(coalesce(p_reason, ''));
  if char_length(clean) < 1 or char_length(clean) > 2000 then
    raise exception 'reason required' using errcode = '42501';
  end if;
  return clean;
end;
$$;

create or replace function public.admin_delete_waitlist(p_id uuid, p_reason text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid;
  previous jsonb;
  audit_id uuid;
begin
  actor := public.require_admin();
  select jsonb_build_object(
    'locale', locale,
    'status', status,
    'source', source,
    'consent_at', consent_at,
    'confirmed_at', confirmed_at
  )
  into previous
  from public.waitlist
  where id = p_id;

  if previous is null then
    raise exception 'not found' using errcode = 'P0002';
  end if;

  delete from public.waitlist where id = p_id;

  audit_id := public.record_admin_audit(
    actor,
    'aal2',
    'waitlist.delete',
    'waitlist',
    p_id::text,
    previous,
    null,
    public.require_reason(p_reason)
  );
  return audit_id;
end;
$$;

create or replace function public.review_reason_for(p_seller uuid, p_listing uuid)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  seller_type text;
  created_at timestamptz;
  prior_published integer;
begin
  select profiles.seller_type::text, profiles.created_at
  into seller_type, created_at
  from public.profiles
  where profiles.id = p_seller;

  if seller_type is null then
    return null;
  end if;
  if seller_type = 'haendler' then
    return 'merchant';
  end if;
  if created_at > now() - interval '30 days' then
    return 'new_customer';
  end if;

  select count(*)
  into prior_published
  from public.listings
  where seller_id = p_seller
    and id is distinct from p_listing
    and status::text = 'published';

  if prior_published = 0 then
    return 'new_customer';
  end if;
  return null;
end;
$$;

-- Händler und Neukunden gehen nicht direkt online. Gemeldete Inserate bleiben
-- über submit_content_report() in der Warteschlange, auch wenn sie schon online sind.
-- Privilegiertes SQL (nicht anon/authenticated) und is_admin() bleiben unberührt,
-- damit bestehende Freigaben und der Seed nicht umgeschrieben werden.
create or replace function public.hold_listing_for_review()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text;
  already_approved boolean;
begin
  perform set_config('emporobot.listing_review_reason', '', true);
  perform set_config('emporobot.listing_review_id', '', true);

  -- security definer setzt current_user auf den Besitzer. Die gesetzte Rolle
  -- bleibt in der GUC role (SET ROLE / PostgREST).
  if current_setting('role', true) is distinct from 'authenticated'
     and current_setting('role', true) is distinct from 'anon' then
    return new;
  end if;
  if coalesce(public.is_admin(), false) then
    return new;
  end if;
  if new.status::text is distinct from 'published' then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.status::text is distinct from 'draft' then
    return new;
  end if;

  select exists (
    select 1
    from public.listing_reviews
    where listing_id = new.id
      and reason in ('merchant', 'new_customer')
      and status = 'approved'
  )
  into already_approved;
  if already_approved then
    return new;
  end if;

  v_reason := public.review_reason_for(new.seller_id, new.id);
  if v_reason is null then
    return new;
  end if;

  new.status := 'paused';
  perform set_config('emporobot.listing_review_reason', v_reason, true);
  perform set_config('emporobot.listing_review_id', new.id::text, true);
  return new;
end;
$$;

create or replace function public.open_listing_review()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text;
begin
  v_reason := nullif(current_setting('emporobot.listing_review_reason', true), '');
  if v_reason is null or current_setting('emporobot.listing_review_id', true) is distinct from new.id::text then
    return new;
  end if;
  if v_reason not in ('merchant', 'new_customer', 'reported') then
    return new;
  end if;
  if not exists (
    select 1
    from public.listing_reviews
    where listing_id = new.id
      and reason = v_reason
      and status = 'open'
  ) then
    insert into public.listing_reviews (listing_id, reason)
    values (new.id, v_reason);
  end if;
  perform set_config('emporobot.listing_review_reason', '', true);
  return new;
end;
$$;

create trigger listings_review_hold
  before insert or update of status on public.listings
  for each row execute function public.hold_listing_for_review();

create trigger listings_review_open
  after insert or update of status on public.listings
  for each row execute function public.open_listing_review();

create or replace function public.block_suspended_seller()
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
  if exists (
    select 1
    from public.account_states
    where user_id = new.seller_id
      and status = 'suspended'
  ) then
    raise exception 'account suspended' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger listings_block_suspended
  before insert or update on public.listings
  for each row execute function public.block_suspended_seller();

create or replace function public.admin_decide_listing(p_id uuid, p_decision text, p_reason text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid;
  rev public.listing_reviews%rowtype;
  clean text;
  audit_id uuid;
begin
  actor := public.require_admin();
  if p_decision not in ('approved', 'rejected') then
    raise exception 'not found' using errcode = 'P0002';
  end if;
  clean := nullif(btrim(coalesce(p_reason, '')), '');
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

  update public.listing_reviews
  set status = p_decision,
      decided_at = now(),
      decision_reason = clean
  where id = p_id;

  if p_decision = 'rejected' then
    update public.listings
    set status = 'hidden'
    where id = rev.listing_id
      and status::text is distinct from 'sold';
  elsif rev.reason in ('merchant', 'new_customer') then
    update public.listings
    set status = 'published'
    where id = rev.listing_id
      and status::text in ('paused', 'draft', 'hidden');
  end if;

  audit_id := public.record_admin_audit(
    actor,
    'aal2',
    case when p_decision = 'approved' then 'listing.approve' else 'listing.reject' end,
    'listing_reviews',
    p_id::text,
    jsonb_build_object('status', 'open', 'reason', rev.reason, 'listing_id', rev.listing_id),
    jsonb_build_object('status', p_decision, 'reason', rev.reason, 'listing_id', rev.listing_id),
    coalesce(clean, 'freigegeben')
  );
  return audit_id;
end;
$$;

create or replace function public.submit_content_report(
  p_listing_id uuid,
  p_subject text,
  p_statement text,
  p_reporter_name text,
  p_reporter_email text,
  p_good_faith boolean,
  p_urgent boolean
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_id uuid;
  email text;
begin
  if auth.uid() is null then
    raise exception 'sign-in required' using errcode = '42501';
  end if;
  if coalesce(p_good_faith, false) is distinct from true then
    raise exception 'good faith required' using errcode = '42501';
  end if;
  email := lower(btrim(coalesce(p_reporter_email, '')));
  if p_listing_id is not null and not exists (select 1 from public.listings where id = p_listing_id) then
    raise exception 'not found' using errcode = 'P0002';
  end if;

  insert into public.content_reports (
    listing_id, subject, statement, reporter_name, reporter_email, good_faith, urgent
  ) values (
    p_listing_id,
    btrim(p_subject),
    btrim(p_statement),
    btrim(p_reporter_name),
    email,
    true,
    coalesce(p_urgent, false)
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

create or replace function public.admin_decide_report(p_id uuid, p_status text, p_reason text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid;
  current_status text;
  clean text;
  audit_id uuid;
begin
  actor := public.require_admin();
  clean := public.require_reason(p_reason);
  if p_status not in ('review', 'closed') then
    raise exception 'not found' using errcode = 'P0002';
  end if;

  select status into current_status
  from public.content_reports
  where id = p_id
    and status in ('open', 'review');
  if current_status is null then
    raise exception 'not found' using errcode = 'P0002';
  end if;

  update public.content_reports
  set status = p_status,
      decision_reason = clean,
      decision = case when p_status = 'closed' then clean else decision end,
      decided_at = case when p_status = 'closed' then now() else decided_at end
  where id = p_id;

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

create or replace function public.admin_set_account_state(p_user_id uuid, p_status text, p_reason text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid;
  previous text;
  clean text;
  audit_id uuid;
  owner_others integer;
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

  select status into previous from public.account_states where user_id = p_user_id;
  insert into public.account_states (user_id, status)
  values (p_user_id, p_status)
  on conflict (user_id) do update
  set status = excluded.status,
      updated_at = now();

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

create or replace function public.admin_set_merchant_verification(p_user_id uuid, p_verified boolean, p_reason text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid;
  clean text;
  stamp timestamptz;
  audit_id uuid;
begin
  actor := public.require_admin();
  clean := public.require_reason(p_reason);
  if not exists (select 1 from public.profiles where id = p_user_id) then
    raise exception 'not found' using errcode = 'P0002';
  end if;

  if p_verified then
    update public.profiles set seller_type = 'haendler' where id = p_user_id;
    stamp := now();
  else
    stamp := null;
  end if;

  insert into public.account_states (user_id, merchant_verified_at)
  values (p_user_id, stamp)
  on conflict (user_id) do update
  set merchant_verified_at = excluded.merchant_verified_at,
      updated_at = now();

  audit_id := public.record_admin_audit(
    actor,
    'aal2',
    case when p_verified then 'account.verify_merchant' else 'account.unverify_merchant' end,
    'profiles',
    p_user_id::text,
    null,
    jsonb_build_object('merchant_verified', p_verified),
    clean
  );
  return audit_id;
end;
$$;

create or replace function public.admin_set_user_role(
  p_user_id uuid,
  p_role text,
  p_enabled boolean,
  p_reason text
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid;
  clean text;
  others integer;
  changed integer;
  audit_id uuid;
begin
  actor := public.require_admin();
  clean := public.require_reason(p_reason);
  if not exists (select 1 from public.profiles where id = p_user_id) then
    raise exception 'not found' using errcode = 'P0002';
  end if;
  if not exists (select 1 from public.app_roles where role = p_role) then
    raise exception 'not found' using errcode = 'P0002';
  end if;
  if p_role = 'owner' and coalesce(public.has_role('owner'), false) is distinct from true then
    raise exception 'admin required' using errcode = '42501';
  end if;
  if p_role = 'owner' and p_enabled is distinct from true then
    select count(*) into others
    from public.user_roles
    where role = 'owner'
      and user_id is distinct from p_user_id;
    if others = 0 then
      raise exception 'last_owner' using errcode = '42501';
    end if;
    if p_user_id = actor then
      raise exception 'self_lockout' using errcode = '42501';
    end if;
  end if;
  if p_user_id = actor
     and p_role in ('owner', 'admin')
     and p_enabled is distinct from true then
    raise exception 'self_lockout' using errcode = '42501';
  end if;

  if p_enabled then
    insert into public.user_roles (user_id, role, granted_by)
    values (p_user_id, p_role, actor)
    on conflict (user_id, role) do nothing;
    get diagnostics changed = row_count;
  else
    delete from public.user_roles
    where user_id = p_user_id
      and role = p_role;
    get diagnostics changed = row_count;
  end if;

  if changed = 0 then
    raise exception 'not found' using errcode = 'P0002';
  end if;

  audit_id := public.record_admin_audit(
    actor,
    'aal2',
    case when p_enabled then 'account.role_grant' else 'account.role_revoke' end,
    'user_roles',
    p_user_id::text,
    null,
    jsonb_build_object('role', p_role, 'enabled', p_enabled),
    clean
  );
  return audit_id;
end;
$$;

create or replace function public.admin_request_confirmation(
  p_action text,
  p_target_id text,
  p_reason text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid;
  clean text;
  target uuid;
  new_id uuid;
  confirm_at timestamptz;
  target_table text;
begin
  actor := public.require_admin();
  clean := public.require_reason(p_reason);
  if p_action not in ('waitlist.export', 'profile.export', 'profile.delete') then
    raise exception 'not found' using errcode = 'P0002';
  end if;

  if p_action = 'waitlist.export' then
    target_table := 'waitlist';
    p_target_id := null;
  else
    target_table := 'profiles';
    begin
      target := p_target_id::uuid;
    exception when invalid_text_representation then
      raise exception 'not found' using errcode = 'P0002';
    end;
    if not exists (select 1 from public.profiles where id = target) then
      raise exception 'not found' using errcode = 'P0002';
    end if;
    if p_action = 'profile.delete' and target = actor then
      raise exception 'self_lockout' using errcode = '42501';
    end if;
    if p_action = 'profile.delete' and exists (
      select 1 from public.user_roles where user_id = target and role = 'owner'
    ) then
      raise exception 'self_lockout' using errcode = '42501';
    end if;
    p_target_id := target::text;
  end if;

  if exists (
    select 1
    from public.admin_pending_actions
    where actor_id = actor
      and action = p_action
      and target_id is not distinct from p_target_id
      and status = 'pending'
  ) then
    raise exception 'already pending' using errcode = '42501';
  end if;

  confirm_at := now() + interval '24 hours';
  insert into public.admin_pending_actions (
    actor_id, action, target_table, target_id, reason, confirm_after
  ) values (
    actor, p_action, target_table, p_target_id, clean, confirm_at
  )
  returning id into new_id;

  perform public.record_admin_audit(
    actor,
    'aal2',
    p_action || '.request',
    target_table,
    coalesce(p_target_id, 'list'),
    null,
    jsonb_build_object('confirm_after', confirm_at, 'pending_id', new_id),
    clean
  );

  return jsonb_build_object('id', new_id, 'confirm_after', confirm_at, 'action', p_action);
end;
$$;

create or replace function public.admin_withdraw_confirmation(p_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid;
  row public.admin_pending_actions%rowtype;
  audit_id uuid;
begin
  actor := public.require_admin();
  select * into row
  from public.admin_pending_actions
  where id = p_id
    and actor_id = actor
    and status = 'pending';
  if not found then
    raise exception 'not found' using errcode = 'P0002';
  end if;

  update public.admin_pending_actions
  set status = 'withdrawn',
      resolved_at = now()
  where id = p_id;

  audit_id := public.record_admin_audit(
    actor,
    'aal2',
    row.action || '.withdraw',
    row.target_table,
    coalesce(row.target_id, 'list'),
    jsonb_build_object('status', 'pending'),
    jsonb_build_object('status', 'withdrawn'),
    row.reason
  );
  return audit_id;
end;
$$;

create or replace function public.admin_confirm_action(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid;
  row public.admin_pending_actions%rowtype;
  target uuid;
begin
  actor := public.require_admin();
  select * into row
  from public.admin_pending_actions
  where id = p_id
    and actor_id = actor
    and status = 'pending';
  if not found then
    raise exception 'not found' using errcode = 'P0002';
  end if;
  if row.confirm_after > now() then
    raise exception 'too early' using errcode = '42501';
  end if;

  if row.action = 'profile.delete' then
    target := row.target_id::uuid;
    if target = actor or exists (
      select 1 from public.user_roles where user_id = target and role = 'owner'
    ) then
      raise exception 'self_lockout' using errcode = '42501';
    end if;
    update public.profiles
    set display_name = 'deleted'
    where id = target;
    insert into public.account_states (user_id, status)
    values (target, 'suspended')
    on conflict (user_id) do update
    set status = 'suspended',
        updated_at = now();
    update public.listings
    set status = 'hidden'
    where seller_id = target
      and status::text in ('published', 'paused', 'draft');
  end if;

  update public.admin_pending_actions
  set status = 'confirmed',
      resolved_at = now()
  where id = p_id;

  perform public.record_admin_audit(
    actor,
    'aal2',
    row.action || '.confirm',
    row.target_table,
    coalesce(row.target_id, 'list'),
    jsonb_build_object('status', 'pending'),
    jsonb_build_object('status', 'confirmed'),
    row.reason
  );

  return jsonb_build_object(
    'id', p_id,
    'action', row.action,
    'target_id', row.target_id,
    'confirmed', true
  );
end;
$$;

revoke all on function public.require_admin() from public, anon, authenticated;
revoke all on function public.require_reason(text) from public, anon, authenticated;
revoke all on function public.admin_delete_waitlist(uuid, text) from public, anon, authenticated;
revoke all on function public.review_reason_for(uuid, uuid) from public, anon, authenticated;
revoke all on function public.hold_listing_for_review() from public, anon, authenticated;
revoke all on function public.open_listing_review() from public, anon, authenticated;
revoke all on function public.block_suspended_seller() from public, anon, authenticated;
revoke all on function public.admin_decide_listing(uuid, text, text) from public, anon, authenticated;
revoke all on function public.submit_content_report(uuid, text, text, text, text, boolean, boolean) from public, anon, authenticated;
revoke all on function public.admin_decide_report(uuid, text, text) from public, anon, authenticated;
revoke all on function public.admin_set_account_state(uuid, text, text) from public, anon, authenticated;
revoke all on function public.admin_set_merchant_verification(uuid, boolean, text) from public, anon, authenticated;
revoke all on function public.admin_set_user_role(uuid, text, boolean, text) from public, anon, authenticated;
revoke all on function public.admin_request_confirmation(text, text, text) from public, anon, authenticated;
revoke all on function public.admin_withdraw_confirmation(uuid) from public, anon, authenticated;
revoke all on function public.admin_confirm_action(uuid) from public, anon, authenticated;

grant execute on function public.admin_delete_waitlist(uuid, text) to authenticated;
grant execute on function public.admin_decide_listing(uuid, text, text) to authenticated;
grant execute on function public.submit_content_report(uuid, text, text, text, text, boolean, boolean) to authenticated;
grant execute on function public.admin_decide_report(uuid, text, text) to authenticated;
grant execute on function public.admin_set_account_state(uuid, text, text) to authenticated;
grant execute on function public.admin_set_merchant_verification(uuid, boolean, text) to authenticated;
grant execute on function public.admin_set_user_role(uuid, text, boolean, text) to authenticated;
grant execute on function public.admin_request_confirmation(text, text, text) to authenticated;
grant execute on function public.admin_withdraw_confirmation(uuid) to authenticated;
grant execute on function public.admin_confirm_action(uuid) to authenticated;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    execute 'grant select on table public.account_states, public.content_reports, public.listing_reviews, public.admin_pending_actions, public.waitlist_signups to service_role';
    execute 'grant execute on function public.admin_delete_waitlist(uuid, text), public.admin_decide_listing(uuid, text, text), public.submit_content_report(uuid, text, text, text, text, boolean, boolean), public.admin_decide_report(uuid, text, text), public.admin_set_account_state(uuid, text, text), public.admin_set_merchant_verification(uuid, boolean, text), public.admin_set_user_role(uuid, text, boolean, text), public.admin_request_confirmation(text, text, text), public.admin_withdraw_confirmation(uuid), public.admin_confirm_action(uuid) to service_role';
  end if;
end
$$;
