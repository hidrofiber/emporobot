ALTER TYPE "public"."listing_status" ADD VALUE 'paused';--> statement-breakpoint

-- Privileg: nicht mehr „kein JWT“, sondern eine Rolle außer anon/authenticated
-- oder JWT-Rolle service_role oder Admin. anon und authenticated ohne uid bleiben draußen.
-- hidden setzt nur die Moderation. Verkäufer schalten published ↔ paused.
-- Neue bzw. ersetzte Funktionen bekommen EXECUTE ausdrücklich, weil PUBLIC es nicht mehr hat.

create or replace function public.protect_profile_role()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  privileged boolean;
begin
  privileged :=
    current_user not in ('anon', 'authenticated')
    or coalesce(auth.jwt()->>'role', '') = 'service_role'
    or public.is_admin();

  if privileged then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.role::text is distinct from 'user' then
      raise exception 'role cannot be chosen on insert';
    end if;
    return new;
  end if;

  if new.role is distinct from old.role then
    raise exception 'role is immutable for this user';
  end if;

  return new;
end;
$$;--> statement-breakpoint

create or replace function public.protect_listing_fields()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  privileged boolean;
begin
  privileged :=
    current_user not in ('anon', 'authenticated')
    or coalesce(auth.jwt()->>'role', '') = 'service_role'
    or public.is_admin();

  if tg_op = 'INSERT' then
    if new.inspection_status::text is distinct from 'none' and not privileged then
      raise exception 'inspection_status cannot be set by the seller';
    end if;
    if new.status::text = 'hidden' and not privileged then
      raise exception 'hidden is reserved for moderation';
    end if;
    return new;
  end if;

  if not privileged and new.inspection_status is distinct from old.inspection_status then
    raise exception 'inspection_status cannot be changed by the seller';
  end if;

  if not privileged
     and new.status::text = 'hidden'
     and old.status::text is distinct from 'hidden' then
    raise exception 'hidden is reserved for moderation';
  end if;

  if not privileged
     and old.status::text = 'hidden'
     and new.status::text is distinct from 'hidden' then
    raise exception 'hidden listings cannot be moved by the seller';
  end if;

  return new;
end;
$$;--> statement-breakpoint

create or replace function public.protect_listing_media_fields()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  privileged boolean;
begin
  privileged :=
    current_user not in ('anon', 'authenticated')
    or coalesce(auth.jwt()->>'role', '') = 'service_role'
    or public.is_admin();

  if tg_op = 'INSERT' then
    if new.exif_stripped and not privileged then
      raise exception 'exif_stripped cannot be set by the seller';
    end if;
    return new;
  end if;

  if new.storage_path is distinct from old.storage_path and not privileged then
    new.exif_stripped := false;
  elsif not privileged and new.exif_stripped is distinct from old.exif_stripped then
    raise exception 'exif_stripped cannot be changed by the seller';
  end if;

  return new;
end;
$$;--> statement-breakpoint

grant execute on function public.protect_profile_role() to anon, authenticated;--> statement-breakpoint
grant execute on function public.protect_listing_fields() to anon, authenticated;--> statement-breakpoint
grant execute on function public.protect_listing_media_fields() to anon, authenticated;--> statement-breakpoint

comment on policy listings_select on public.listings is
  'Fremde Zeilen nur bei status published. paused sieht der Verkäufer selbst. hidden ist Moderation.';
