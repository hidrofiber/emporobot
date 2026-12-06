-- „zzgl. MwSt.“ (vat_mode = plus_vat) nur für Händler.
-- Bestehende Zeilen bleiben unverändert: kein UPDATE und kein DELETE.
-- Der Trigger gilt erst für spätere Schreibvorgänge.

create or replace function public.listings_plus_vat_requires_dealer()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  kind text;
begin
  if new.vat_mode is distinct from 'plus_vat' then
    return new;
  end if;

  select profile.seller_type::text
  into kind
  from public.profiles as profile
  where profile.id = new.seller_id;

  if kind is distinct from 'haendler' then
    raise exception 'plus_vat is only allowed for dealers'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

comment on function public.listings_plus_vat_requires_dealer() is
  'Verhindert plus_vat, wenn der Verkäufer kein Händler ist. Bestehende Zeilen bleiben liegen.';

revoke all on function public.listings_plus_vat_requires_dealer() from public, anon, authenticated;

drop trigger if exists listings_plus_vat_dealer on public.listings;
create trigger listings_plus_vat_dealer
  before insert or update on public.listings
  for each row
  execute function public.listings_plus_vat_requires_dealer();
