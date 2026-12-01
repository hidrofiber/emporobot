-- M4: Kaufanfragen mit offenen, beantworteten und geschlossenen Status,
-- Zugriff nur für die beteiligten Parteien, kein Versand an sich selbst,
-- nur auf veröffentlichte Inserate aktiver Konten, Status nur durch den
-- Verkäufer, Grundschutz gegen Anfragen-Spam.
-- M5 nutzt die bestehende Funktion submit_content_report(). Sie nimmt die
-- listing_id entgegen und gibt die Vorgangsnummer (uuid) zurück. Keine
-- zweite Melde-Funktion.

update public.purchase_requests
set status = 'open'
where status::text = 'pending';

update public.purchase_requests
set status = 'replied'
where status::text = 'accepted';

update public.purchase_requests
set status = 'closed'
where status::text in ('declined', 'withdrawn');

alter table public.purchase_requests
  alter column status set default 'open';

alter table public.purchase_requests
  alter column delivery_country set default '';

alter table public.purchase_requests
  drop constraint if exists purchase_requests_buyer_name_length;
alter table public.purchase_requests
  add constraint purchase_requests_buyer_name_length
  check (char_length(btrim(buyer_name)) between 1 and 200);

alter table public.purchase_requests
  drop constraint if exists purchase_requests_buyer_email_shape;
alter table public.purchase_requests
  add constraint purchase_requests_buyer_email_shape
  check (
    buyer_email = lower(buyer_email)
    and char_length(buyer_email) between 3 and 254
    and buyer_email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
  );

alter table public.purchase_requests
  drop constraint if exists purchase_requests_message_length;
alter table public.purchase_requests
  add constraint purchase_requests_message_length
  check (message is null or char_length(btrim(message)) between 1 and 4000);

create index if not exists purchase_requests_buyer_created_idx
  on public.purchase_requests (buyer_id, created_at desc);

comment on table public.purchase_requests is
  'Kaufanfragen. Die E-Mail des Verkäufers steht hier nicht. buyer_email ist die Kontaktadresse, die der Käufer für diese Anfrage angegeben hat.';

-- Fehlende account_states-Zeile zählt als aktiv. Gesperrt und eingeschränkt nicht.
create or replace function public.account_can_trade(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_user_id is not null
    and exists (
      select 1
      from public.profiles
      where id = p_user_id
    )
    and not exists (
      select 1
      from public.account_states
      where user_id = p_user_id
        and status in ('restricted', 'suspended')
    );
$$;

create or replace function public.purchase_request_block_reason(
  p_listing_id uuid,
  p_buyer_id uuid,
  p_status text
) returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  seller uuid;
  listing_status text;
begin
  if auth.uid() is null or p_buyer_id is distinct from auth.uid() then
    return 'buyer_mismatch';
  end if;
  if p_status is distinct from 'open' then
    return 'status';
  end if;
  if not public.account_can_trade(auth.uid()) then
    return 'account_blocked';
  end if;

  select seller_id, status::text
  into seller, listing_status
  from public.listings
  where id = p_listing_id;

  if seller is null then
    return 'not_found';
  end if;
  if seller = auth.uid() or seller = p_buyer_id then
    return 'own_listing';
  end if;
  if listing_status is distinct from 'published' then
    return 'not_published';
  end if;
  if not public.account_can_trade(seller) then
    return 'seller_blocked';
  end if;
  if exists (
    select 1
    from public.purchase_requests
    where buyer_id = auth.uid()
      and listing_id = p_listing_id
      and created_at > now() - interval '10 minutes'
  ) then
    return 'rate_limited';
  end if;
  if (
    select count(*)
    from public.purchase_requests
    where buyer_id = auth.uid()
      and created_at > now() - interval '1 hour'
  ) >= 10 then
    return 'rate_limited';
  end if;
  return null;
end;
$$;

create or replace function public.purchase_request_insert_allowed(
  p_listing_id uuid,
  p_buyer_id uuid,
  p_status text
) returns boolean
language sql
volatile
security definer
set search_path = ''
as $$
  select public.purchase_request_block_reason(p_listing_id, p_buyer_id, p_status) is null;
$$;

create or replace function public.enforce_purchase_request_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  reason text;
begin
  if current_user not in ('anon', 'authenticated') then
    return new;
  end if;

  new.buyer_name := btrim(coalesce(new.buyer_name, ''));
  new.buyer_email := lower(btrim(coalesce(new.buyer_email, '')));
  new.delivery_country := btrim(coalesce(new.delivery_country, ''));
  if new.message is not null then
    new.message := nullif(btrim(new.message), '');
  end if;
  if new.status::text = 'pending' then
    new.status := 'open';
  end if;

  reason := public.purchase_request_block_reason(new.listing_id, new.buyer_id, new.status::text);
  if reason is not null then
    raise exception '%', reason using errcode = '42501';
  end if;
  return new;
end;
$$;

create or replace function public.enforce_purchase_request_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user not in ('anon', 'authenticated') then
    return new;
  end if;

  if new.id is distinct from old.id
     or new.listing_id is distinct from old.listing_id
     or new.buyer_id is distinct from old.buyer_id
     or new.buyer_name is distinct from old.buyer_name
     or new.buyer_email is distinct from old.buyer_email
     or new.delivery_country is distinct from old.delivery_country
     or new.offer_amount_minor is distinct from old.offer_amount_minor
     or new.offer_currency is distinct from old.offer_currency
     or new.message is distinct from old.message
     or new.mediator_ack is distinct from old.mediator_ack
     or new.created_at is distinct from old.created_at
  then
    raise exception 'immutable' using errcode = '42501';
  end if;

  if public.is_admin() then
    return new;
  end if;

  if not exists (
    select 1
    from public.listings
    where id = old.listing_id
      and seller_id = auth.uid()
  ) then
    raise exception 'seller_only' using errcode = '42501';
  end if;

  if new.status::text not in ('open', 'replied', 'closed') then
    raise exception 'status' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists purchase_requests_guard_insert on public.purchase_requests;
create trigger purchase_requests_guard_insert
  before insert on public.purchase_requests
  for each row execute function public.enforce_purchase_request_insert();

drop trigger if exists purchase_requests_guard_update on public.purchase_requests;
create trigger purchase_requests_guard_update
  before update on public.purchase_requests
  for each row execute function public.enforce_purchase_request_update();

drop policy if exists purchase_requests_insert on public.purchase_requests;
create policy purchase_requests_insert
  on public.purchase_requests
  for insert
  to authenticated
  with check (
    public.purchase_request_insert_allowed(listing_id, buyer_id, status::text)
  );

drop policy if exists purchase_requests_update_seller on public.purchase_requests;
create policy purchase_requests_update_seller
  on public.purchase_requests
  for update
  to authenticated
  using (
    exists (
      select 1
      from public.listings
      where public.listings.id = purchase_requests.listing_id
        and public.listings.seller_id = auth.uid()
    )
  )
  with check (
    status::text in ('open', 'replied', 'closed')
    and exists (
      select 1
      from public.listings
      where public.listings.id = purchase_requests.listing_id
        and public.listings.seller_id = auth.uid()
    )
  );

revoke all on table public.purchase_requests from anon;
revoke update on table public.purchase_requests from authenticated;
grant update (status) on table public.purchase_requests to authenticated;

revoke all on function public.account_can_trade(uuid) from public, anon, authenticated;
revoke all on function public.purchase_request_block_reason(uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.purchase_request_insert_allowed(uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.enforce_purchase_request_insert() from public, anon, authenticated;
revoke all on function public.enforce_purchase_request_update() from public, anon, authenticated;

grant execute on function public.purchase_request_block_reason(uuid, uuid, text) to anon, authenticated;
grant execute on function public.purchase_request_insert_allowed(uuid, uuid, text) to authenticated;
grant execute on function public.enforce_purchase_request_insert() to anon, authenticated;
grant execute on function public.enforce_purchase_request_update() to anon, authenticated;

-- Postfach ohne Verkäufer-E-Mail. direction trennt eingehend und ausgehend.
create or replace function public.purchase_request_inbox()
returns table (
  id uuid,
  listing_id uuid,
  buyer_id uuid,
  buyer_name text,
  buyer_email text,
  message text,
  status text,
  created_at timestamptz,
  listing_title text,
  seller_id uuid,
  direction text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    r.id,
    r.listing_id,
    r.buyer_id,
    r.buyer_name,
    r.buyer_email,
    r.message,
    case r.status::text
      when 'pending' then 'open'
      when 'accepted' then 'replied'
      when 'declined' then 'closed'
      when 'withdrawn' then 'closed'
      else r.status::text
    end as status,
    r.created_at,
    l.title as listing_title,
    l.seller_id,
    case
      when l.seller_id = auth.uid() then 'incoming'
      else 'outgoing'
    end as direction
  from public.purchase_requests r
  join public.listings l on l.id = r.listing_id
  where auth.uid() is not null
    and l.seller_id is distinct from r.buyer_id
    and (r.buyer_id = auth.uid() or l.seller_id = auth.uid());
$$;

comment on function public.purchase_request_inbox() is
  'Eingehende und ausgehende Kaufanfragen der angemeldeten Person. Liest auth.users nicht und gibt keine Verkäufer-E-Mail zurück.';

revoke all on function public.purchase_request_inbox() from public, anon, authenticated;
grant execute on function public.purchase_request_inbox() to authenticated;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    execute 'grant execute on function public.account_can_trade(uuid), public.purchase_request_block_reason(uuid, uuid, text), public.purchase_request_insert_allowed(uuid, uuid, text), public.purchase_request_inbox() to service_role';
  end if;
end
$$;
