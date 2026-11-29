-- Feste IDs für die fünf Kategorien der Startseite.
-- 20261129203700_seed_reference.sql hat die Slugs ohne ID angelegt.
-- Der Beispiel-Seed schreibt diese Primärschlüssel nicht mehr um.
-- Bestehende listings.category_id und categories.parent_id wandern mit,
-- weil der Fremdschlüssel ON UPDATE NO ACTION ist. Danach gilt wieder NO ACTION.
-- Der Insert ist idempotent: ein zweiter Lauf ändert keine Zeile.

alter table public.listings drop constraint listings_category_id_categories_id_fk;
alter table public.listings
  add constraint listings_category_id_categories_id_fk
  foreign key (category_id) references public.categories (id)
  on delete restrict
  on update cascade;

alter table public.categories drop constraint categories_parent_id_fkey;
alter table public.categories
  add constraint categories_parent_id_fkey
  foreign key (parent_id) references public.categories (id)
  on delete set null
  on update cascade;

update public.categories as category
set id = fixed.id
from (
  values
    ('a1000000-0000-4000-8000-000000000001'::uuid, 'humanoid'),
    ('a1000000-0000-4000-8000-000000000002'::uuid, 'industrial'),
    ('a1000000-0000-4000-8000-000000000003'::uuid, 'service'),
    ('a1000000-0000-4000-8000-000000000004'::uuid, 'home'),
    ('a1000000-0000-4000-8000-000000000005'::uuid, 'drone')
) as fixed(id, slug)
where category.slug = fixed.slug
  and category.id is distinct from fixed.id;

insert into public.categories (id, slug, name_de, name_en)
values
  ('a1000000-0000-4000-8000-000000000001', 'humanoid', 'Humanoide', 'Humanoids'),
  ('a1000000-0000-4000-8000-000000000002', 'industrial', 'Industrie', 'Industrial'),
  ('a1000000-0000-4000-8000-000000000003', 'service', 'Service', 'Service'),
  ('a1000000-0000-4000-8000-000000000004', 'home', 'Haushalt', 'Household'),
  ('a1000000-0000-4000-8000-000000000005', 'drone', 'Drohnen', 'Drones')
on conflict (slug) do nothing;

alter table public.listings drop constraint listings_category_id_categories_id_fk;
alter table public.listings
  add constraint listings_category_id_categories_id_fk
  foreign key (category_id) references public.categories (id)
  on delete restrict;

alter table public.categories drop constraint categories_parent_id_fkey;
alter table public.categories
  add constraint categories_parent_id_fkey
  foreign key (parent_id) references public.categories (id)
  on delete set null;
