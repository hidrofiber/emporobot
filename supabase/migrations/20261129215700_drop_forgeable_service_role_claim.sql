-- Folge zu 20261129213343_listing_status_paused.sql. Die Datei bleibt unverändert.
-- auth.jwt()->>'role' = 'service_role' ist kein Privileg: bei direktem SQL
-- lässt sich der Claim setzen, ohne die Datenbankrolle service_role zu haben.
-- Die Datenbankrolle service_role umgeht RLS und ist über current_user
-- privilegiert, weil sie weder anon noch authenticated ist.
-- Policies enthalten die Klausel nicht. Ersetzt werden die drei Trigger-Funktionen.
-- Ein Verkäufer darf sold wieder auf published setzen. hidden bleibt Moderation.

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
$$;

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
$$;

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
$$;

grant execute on function public.protect_profile_role() to anon, authenticated;
grant execute on function public.protect_listing_fields() to anon, authenticated;
grant execute on function public.protect_listing_media_fields() to anon, authenticated;
