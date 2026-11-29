-- Stammdaten. Demo-Inserate kommen erst in P2.
-- Kategorien entsprechen der Reihenfolge auf der Startseite.

insert into public.categories (slug, name_de, name_en)
values
  ('humanoid', 'Humanoide', 'Humanoids'),
  ('industrial', 'Industrie', 'Industrial'),
  ('service', 'Service', 'Service'),
  ('home', 'Haushalt', 'Household'),
  ('drone', 'Drohnen', 'Drones');

insert into public.condition_levels (
  code,
  label_de,
  label_en,
  criteria_de,
  criteria_en,
  sort_order
)
values
  (
    'new',
    'Neu',
    'New',
    'Unbenutzt und vollständig. Keine Gebrauchsspuren, Zubehör wie vom Hersteller geliefert, Originalverpackung oder gleichwertig.',
    'Unused and complete. No signs of wear, accessories as supplied by the manufacturer, original packaging or equivalent.',
    1
  ),
  (
    'like_new',
    'Wie neu',
    'Like new',
    'Kaum benutzt, keine sichtbaren Gebrauchsspuren. Voll funktionsfähig, Zubehör im Wesentlichen vollständig.',
    'Barely used, no visible wear. Fully functional, accessories essentially complete.',
    2
  ),
  (
    'good_used',
    'Gut gebraucht',
    'Good used',
    'Regulär genutzt, mit leichten Spuren. Voll funktionsfähig. Abweichungen vom Neuzustand sind in der Selbstauskunft zu nennen.',
    'Regularly used, with light marks. Fully functional. Anything short of new condition belongs in the seller disclosure.',
    3
  ),
  (
    'used_visible_wear',
    'Gebraucht mit Gebrauchsspuren',
    'Used with visible wear',
    'Deutlich genutzt, sichtbare Spuren an Gehäuse oder Verschleißteilen. Funktion ist gegeben. Bekannte Mängel gehören in die Selbstauskunft.',
    'Clearly used, with visible marks on the housing or wear parts. Still functional. Known faults belong in the seller disclosure.',
    4
  ),
  (
    'for_parts',
    'Für Teile / defekt',
    'For parts / defective',
    'Nicht betriebsbereit oder nur als Ersatzteilspender geeignet. Defekte und fehlende Teile sind vollständig zu beschreiben.',
    'Not operational, or useful for spare parts only. Defects and missing parts must be described in full.',
    5
  );
