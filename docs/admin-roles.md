# Admin-Rollen

Dieser Schritt legt den Rollenkatalog und die Zuordnung an. Es gibt keine Oberfläche und keine Edge Function. `is_admin()` wird strenger: bestehende Policies und die Trigger `protect_*` gelten für ein Admin-Konto nur noch, wenn die Sitzung `aal2` ist.

## Tabellen

`app_roles` ist der Katalog: `owner`, `admin`, `moderator`, `support`, `analyst`, `merchant_ops`. Angemeldete Konten dürfen ihn lesen. `anon` nicht.

`user_roles` ordnet einer Person Rollen zu (`user_id`, `role`, `granted_by`, `granted_at`). Eine Person darf die eigenen Zeilen lesen. Ein Admin mit `aal2` darf alle Zeilen lesen. Schreiben dürfen Clients nicht. Das bleibt der Datenbankrolle `service_role` vorbehalten (im Dashboard die Rolle `postgres`, die RLS umgeht).

## Funktionen

`has_role(text)` ist `security definer`, `stable`, `search_path` leer. Sie ist wahr, wenn `auth.jwt()->>'aal'` genau `aal2` ist und `auth.uid()` die genannte Rolle in `user_roles` hat. Jede Rolle im Katalog ist eine interne Team-Rolle. Künftige Policies für `moderator`, `support`, `analyst` und `merchant_ops` sollen darüber nie ohne 2FA greifen. Wer vor dem 2FA-Schritt prüfen will, ob er eine Rolle hat, liest die eigene Zeile in `user_roles`. Die SELECT-Policy bleibt `user_id = auth.uid() or public.is_admin()` und verlangt dafür kein `aal2`.

`is_admin()` behält die Signatur `is_admin() returns boolean`. Sie ist wahr, wenn `auth.jwt()->>'aal'` genau `aal2` ist und mindestens eines gilt:

- `has_role('owner')` oder `has_role('admin')`
- Übergang: `profiles.role = 'admin'`

`moderator`, `support`, `analyst` und `merchant_ops` machen `is_admin()` nicht wahr. Ein Claim `aal` ohne diese Rolle auch nicht. Die Datenbankrolle `service_role` und jede andere Rolle außer `anon` und `authenticated` bleiben über `current_user` in den Triggern privilegiert, ohne `aal2`. Ein JWT-Claim `role=service_role` bleibt wirkungslos.

## Was jetzt `aal2` braucht

Diese Policies rufen `is_admin()` auf. Mit `aal1` oder ohne `aal` verhalten sie sich wie für ein Konto ohne Admin-Recht. Mit `aal2` wie bisher:

- `profiles_select_own`, `profiles_update_own`
- `listings_select`, `listings_insert`, `listings_update`, `listings_delete`
- `listing_media_select`, `listing_media_insert`, `listing_media_update`, `listing_media_delete`
- `purchase_requests_select`, `purchase_requests_admin_all`

Dieselben Trigger ebenfalls: `protect_profile_role`, `protect_listing_fields`, `protect_listing_media_fields`.

Ein Konto mit `profiles.role = 'admin'`, das sich nur mit `aal1` anmeldet, verliert damit die Admin-Rechte, bis die Sitzung `aal2` ist.

## Owner einmalig setzen

Die Migration trägt niemanden ein und enthält keine User-ID. Einmal im SQL-Editor des Supabase-Dashboards ausführen. Die Sitzung dort läuft als `postgres` und umgeht RLS.

Zuerst prüfen, dass die E-Mail genau ein Konto trifft:

```sql
select id, email
from auth.users
where email = '<e-mail-des-owners>';
```

Dann die Rolle setzen. `granted_by` bleibt leer, weil es die erste Vergabe ist:

```sql
insert into public.user_roles (user_id, role)
select id, 'owner'
from auth.users
where email = '<e-mail-des-owners>';
```

Die Abfrage muss genau eine Zeile einfügen. Die User-ID nicht ins Repo schreiben. `is_admin()` ist danach erst wahr, wenn dieses Konto eine Sitzung mit `aal2` hat. Die Anmeldung mit TOTP kommt in einem späteren Schritt. Bis dahin bleiben Admin-Abfragen über die API leer.
