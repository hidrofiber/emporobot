-- M2. Kontofelder, Inserat-Spalten, listing_images, Status-Schutz, Bucket.
-- Additiv und idempotent. Bereits gemergte Migrationen bleiben unverändert.
-- K-P29-2: authenticated darf nur die eigenen Profilfelder ändern, nie role oder id.

grant update (
  display_name,
  seller_type,
  company_name,
  vat_id,
  country,
  locale,
  display_currency
) on public.profiles to authenticated;

alter table public.listings add column if not exists postal_code text;
alter table public.listings add column if not exists manufacturer text;
alter table public.listings add column if not exists model text;
alter table public.listings add column if not exists year integer;
alter table public.listings add column if not exists operating_hours integer;
alter table public.listings add column if not exists is_new boolean not null default false;
alter table public.listings add column if not exists vat_mode text not null default 'private_no_vat';
alter table public.listings add column if not exists viewing_available boolean not null default false;
alter table public.listings add column if not exists payload text;
alter table public.listings add column if not exists reach_runtime text;
alter table public.listings add column if not exists controller_accessories text;
alter table public.listings add column if not exists maintenance_proof text;
alter table public.listings add column if not exists defects_disclosure text;
alter table public.listings add column if not exists published_at timestamptz;

comment on column public.listings.published_at is
  'Erste echte Freigabe. Setzt nur die Datenbank. Verkäufer können den Wert nicht wählen.';

alter table public.listings drop constraint if exists listings_vat_mode_known;
alter table public.listings
  add constraint listings_vat_mode_known
  check (vat_mode in ('private_no_vat', 'margin_scheme', 'plus_vat'));

alter table public.listings drop constraint if exists listings_year_range;
alter table public.listings
  add constraint listings_year_range
  check (year is null or year between 1950 and 2100);

alter table public.listings drop constraint if exists listings_operating_hours_nonnegative;
alter table public.listings
  add constraint listings_operating_hours_nonnegative
  check (operating_hours is null or operating_hours >= 0);

comment on column public.listings.vat_mode is
  'private_no_vat, margin_scheme oder plus_vat. Der Verkäufer wählt den Hinweis, Emporobot stellt keine Rechnung.';
comment on column public.listings.defects_disclosure is
  'Pflichtangabe bekannter Mängel oder Verschleißteile. known_defects bleibt die ältere Spalte.';

create or replace function public.sync_listing_offer_flags()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.is_new := new.offer_type::text = 'new';
  if current_setting('role', true) in ('authenticated', 'anon') then
    if new.offer_type::text = 'new' and new.condition_code::text is distinct from 'new' then
      raise exception 'new offers use condition new' using errcode = '23514';
    end if;
    if new.offer_type::text = 'used' and new.condition_code::text = 'new' then
      raise exception 'used offers cannot use condition new' using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists listings_sync_offer_flags on public.listings;
create trigger listings_sync_offer_flags
  before insert or update of offer_type, condition_code, is_new on public.listings
  for each row execute function public.sync_listing_offer_flags();

revoke all on function public.sync_listing_offer_flags() from public, anon, authenticated;

-- Händler und Neukonten: jeder Weg nach published wird zur Prüfung,
-- außer die Freigabe kommt von Admin/Service oder das Inserat war schon
-- online (published_at) und wird nur aus der Pause reaktiviert.
-- published_at setzt diese Funktion. Ein Verkäufer kann ihn nicht wählen.
create or replace function public.hold_listing_for_review()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text;
  privileged boolean;
begin
  perform set_config('emporobot.listing_review_reason', '', true);
  perform set_config('emporobot.listing_review_id', '', true);

  privileged :=
    (
      current_setting('role', true) is distinct from 'authenticated'
      and current_setting('role', true) is distinct from 'anon'
    )
    or coalesce(public.is_admin(), false);

  if privileged then
    if new.status::text = 'published' and new.published_at is null then
      new.published_at := now();
    end if;
    return new;
  end if;

  -- published_at gehört der Datenbank. Ein normaler Nutzer kann ihn weder
  -- beim Anlegen vorbelegen noch später allein setzen, um die Pause-Freigabe
  -- zu erschleichen. Eine echte Veröffentlichung setzt ihn weiter unten.
  if tg_op = 'INSERT' then
    new.published_at := null;
  else
    new.published_at := old.published_at;
  end if;

  if tg_op = 'UPDATE'
     and old.status::text = 'pending_review'
     and new.status::text in ('published', 'paused')
     and exists (
       select 1
       from public.listing_reviews
       where listing_id = old.id
         and reason in ('merchant', 'new_customer')
         and status = 'open'
     ) then
    raise exception 'listing is in review' using errcode = '42501';
  end if;

  if new.status::text is distinct from 'published' then
    return new;
  end if;

  v_reason := public.review_reason_for(new.seller_id, new.id);
  if v_reason is null then
    if new.published_at is null then
      new.published_at := now();
    end if;
    return new;
  end if;

  if tg_op = 'UPDATE'
     and old.status::text = 'paused'
     and old.published_at is not null then
    return new;
  end if;

  new.status := 'pending_review';
  perform set_config('emporobot.listing_review_reason', v_reason, true);
  perform set_config('emporobot.listing_review_id', new.id::text, true);
  return new;
end;
$$;

revoke all on function public.hold_listing_for_review() from public, anon, authenticated;

-- Auch ein Update nur von published_at muss den Schutz laufen lassen.
-- Die gemergte Definition hört nur auf status.
drop trigger if exists listings_review_hold on public.listings;
create trigger listings_review_hold
  before insert or update of status, published_at on public.listings
  for each row execute function public.hold_listing_for_review();

-- Gesperrte und eingeschränkte Konten legen nichts an und veröffentlichen nichts.
create or replace function public.block_suspended_seller()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  account_status text;
begin
  if current_setting('role', true) is distinct from 'authenticated'
     and current_setting('role', true) is distinct from 'anon' then
    return new;
  end if;
  if coalesce(public.is_admin(), false) then
    return new;
  end if;
  select status into account_status
  from public.account_states
  where user_id = new.seller_id;
  if account_status = 'suspended' then
    raise exception 'account suspended' using errcode = '42501';
  end if;
  if account_status = 'restricted'
     and (
       tg_op = 'INSERT'
       or new.status::text in ('published', 'pending_review')
     ) then
    raise exception 'account restricted' using errcode = '42501';
  end if;
  return new;
end;
$$;

-- Freigabe muss pending_review wieder online stellen. Die gemergte Funktion
-- kennt nur paused, draft und hidden.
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
      and status::text in ('paused', 'draft', 'hidden', 'pending_review');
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

revoke all on function public.admin_decide_listing(uuid, text, text) from public, anon, authenticated;
grant execute on function public.admin_decide_listing(uuid, text, text) to authenticated;

create or replace function public.block_pending_review_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if current_setting('role', true) is distinct from 'authenticated'
     and current_setting('role', true) is distinct from 'anon' then
    return old;
  end if;
  if coalesce(public.is_admin(), false) then
    return old;
  end if;
  if old.status::text = 'pending_review' then
    raise exception 'listing is in review' using errcode = '42501';
  end if;
  return old;
end;
$$;

drop trigger if exists listings_block_pending_review_delete on public.listings;
create trigger listings_block_pending_review_delete
  before delete on public.listings
  for each row execute function public.block_pending_review_delete();

revoke all on function public.block_pending_review_delete() from public, anon, authenticated;

create table if not exists public.listing_images (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id) on delete cascade,
  storage_path text not null,
  file_name text not null default '',
  position integer not null default 0,
  is_cover boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint listing_images_position_nonnegative check (position >= 0),
  constraint listing_images_storage_path_not_empty check (char_length(btrim(storage_path)) > 0),
  constraint listing_images_storage_path_unique unique (storage_path)
);

create index if not exists listing_images_listing_id_idx on public.listing_images (listing_id);
create unique index if not exists listing_images_one_cover
  on public.listing_images (listing_id)
  where is_cover;

alter table public.listing_images enable row level security;

drop trigger if exists listing_images_set_updated_at on public.listing_images;
create trigger listing_images_set_updated_at
  before update on public.listing_images
  for each row execute function public.set_updated_at();

revoke all on table public.listing_images from public, anon, authenticated;
grant select on public.listing_images to anon, authenticated;
grant insert, update, delete on public.listing_images to authenticated;

drop policy if exists listing_images_select on public.listing_images;
create policy listing_images_select
  on public.listing_images
  for select
  to anon, authenticated
  using (
    exists (
      select 1
      from public.listings
      where public.listings.id = listing_images.listing_id
        and (
          public.listings.status::text = 'published'
          or public.listings.seller_id = auth.uid()
          or public.is_admin()
        )
    )
  );

drop policy if exists listing_images_insert on public.listing_images;
create policy listing_images_insert
  on public.listing_images
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.listings
      where public.listings.id = listing_images.listing_id
        and (public.listings.seller_id = auth.uid() or public.is_admin())
    )
  );

drop policy if exists listing_images_update on public.listing_images;
create policy listing_images_update
  on public.listing_images
  for update
  to authenticated
  using (
    exists (
      select 1
      from public.listings
      where public.listings.id = listing_images.listing_id
        and (public.listings.seller_id = auth.uid() or public.is_admin())
    )
  )
  with check (
    exists (
      select 1
      from public.listings
      where public.listings.id = listing_images.listing_id
        and (public.listings.seller_id = auth.uid() or public.is_admin())
    )
  );

drop policy if exists listing_images_delete on public.listing_images;
create policy listing_images_delete
  on public.listing_images
  for delete
  to authenticated
  using (
    exists (
      select 1
      from public.listings
      where public.listings.id = listing_images.listing_id
        and (public.listings.seller_id = auth.uid() or public.is_admin())
    )
  );

-- Bucket nur, wenn das Storage-Schema da ist. PGlite ohne storage überspringt den Block.
do $listing_images_bucket$
begin
  if exists (
    select 1
    from information_schema.tables
    where table_schema = 'storage' and table_name = 'buckets'
  ) then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values (
      'listing-images',
      'listing-images',
      true,
      8388608,
      array['image/jpeg', 'image/png', 'image/webp']
    )
    on conflict (id) do update
      set name = excluded.name,
          public = excluded.public,
          file_size_limit = excluded.file_size_limit,
          allowed_mime_types = excluded.allowed_mime_types;
  end if;

  if exists (
    select 1
    from information_schema.tables
    where table_schema = 'storage' and table_name = 'objects'
  ) then
    execute 'grant select, insert, update, delete on storage.objects to authenticated';
    execute 'grant select on storage.objects to anon';
    execute 'drop policy if exists listing_images_storage_select on storage.objects';
    execute 'drop policy if exists listing_images_storage_insert on storage.objects';
    execute 'drop policy if exists listing_images_storage_update on storage.objects';
    execute 'drop policy if exists listing_images_storage_delete on storage.objects';
    execute $policy$
      create policy listing_images_storage_select
        on storage.objects
        for select
        to anon, authenticated
        using (bucket_id = 'listing-images')
    $policy$;
    execute $policy$
      create policy listing_images_storage_insert
        on storage.objects
        for insert
        to authenticated
        with check (
          bucket_id = 'listing-images'
          and position('..' in name) = 0
          and (storage.foldername(name))[1] = auth.uid()::text
        )
    $policy$;
    execute $policy$
      create policy listing_images_storage_update
        on storage.objects
        for update
        to authenticated
        using (
          bucket_id = 'listing-images'
          and position('..' in name) = 0
          and (storage.foldername(name))[1] = auth.uid()::text
        )
        with check (
          bucket_id = 'listing-images'
          and position('..' in name) = 0
          and (storage.foldername(name))[1] = auth.uid()::text
        )
    $policy$;
    execute $policy$
      create policy listing_images_storage_delete
        on storage.objects
        for delete
        to authenticated
        using (
          bucket_id = 'listing-images'
          and position('..' in name) = 0
          and (storage.foldername(name))[1] = auth.uid()::text
        )
    $policy$;
  end if;
end
$listing_images_bucket$;
