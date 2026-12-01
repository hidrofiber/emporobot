# Audit-Log und Fehler-Log

Dieser Schritt legt `admin_audit_log` und `error_log` an. Es gibt keine Oberfläche und keine Edge Function. Lesen darf, wer `is_admin()` erfüllt, also eine Admin-Rolle und eine Sitzung `aal2`. Siehe `docs/admin-roles.md`.

## admin_audit_log

Spalten: `id`, `at`, `actor_id`, `actor_aal` (`aal1`, `aal2`, `service`), `action`, `target_table`, `target_id`, `before`, `after`, `reason`. `action` und `target_table` dürfen nicht leer sein. `actor_id` verweist auf `auth.users` und wird leer, wenn das Konto verschwindet. Die Zeile bleibt.

`anon` hat keinen Zugriff. `authenticated` darf nur lesen, und nur Zeilen, wenn `is_admin()` wahr ist. Einfügen, ändern und löschen ist für Clients nicht erlaubt.

`record_admin_audit(actor_id, actor_aal, action, target_table, target_id, before, after, reason)` schreibt eine Zeile und gibt die `id` zurück. Die Funktion ist `security definer` mit leerem `search_path`. Ausführen dürfen die Datenbankrolle `service_role` und der Besitzer der Funktion. `anon` und `authenticated` nicht, auch nicht mit `aal2`.

Ein Trigger verbietet `UPDATE`, `DELETE` und `TRUNCATE` für jede Rolle, auch für den Tabellenbesitzer und `service_role`.

- `UPDATE` gelingt nur dem Fremdschlüssel: er setzt `actor_id` auf leer, nachdem `auth.users` das Konto gelöscht hat, und lässt jede andere Spalte stehen. Ein direktes `UPDATE`, das `actor_id` leert, solange das Konto noch da ist, schlägt fehl.
- `DELETE` gelingt nur, wenn die Transaktion `emporobot.allow_audit_purge` auf `on` setzt und `at` strikt älter als 3 Jahre ist. Jüngere Zeilen bleiben auch dann stehen.
- `purge_admin_audit_log()` setzt dieses Merkmal nur für die eigene Löschung, löscht Zeilen mit `at < now() - interval '3 years'`, setzt das Merkmal danach zurück und gibt die Anzahl zurück. Dieselben Ausführungsrechte wie `record_admin_audit`.

Die Aufbewahrung von 3 Jahren ist die technische Frist aus dem Technikplan. Die rechtliche Prüfung steht noch aus.

## error_log

Spalten: `id`, `at`, `last_seen_at`, `source` (`web`, `edge`, `db`), `level` (`warn`, `error`, `fatal`), `code`, `message` (höchstens 500 Zeichen), `path`, `release`, `fingerprint`, `count` (mindestens 1). Es gibt keine IP-Spalte und keine E-Mail-Spalte.

Lesen wie beim Audit-Log: nur `authenticated` mit `is_admin()`. Schreiben und Ändern darf `service_role` (später das Bündeln nach `fingerprint`). Clients schreiben nicht. `purge_error_log()` löscht Zeilen mit `last_seen_at < now() - interval '30 days'` und gibt die Anzahl zurück. Ausführen dürfen `service_role` und der Besitzer, nicht `anon` oder `authenticated`. `service_role` darf die Tabelle nicht selbst löschen.

`error_log` ist nicht append-only. Der Besitzer der Tabelle kann Zeilen direkt löschen. Der vorgesehene Weg für die Frist ist `purge_error_log()`.

`resolved_at`, `resolved_by` und `resolved_note` kommen in der späteren Migration `20261201150000_admin_a9.sql`. `admin_resolve_error(id, resolved, note)` setzt sie nur mit `is_admin()` bei `aal2` und schreibt dabei `admin_audit_log`.

## Noch nicht in diesem Schritt

Edge Functions, die das Audit-Log schreiben oder Fehler annehmen, kommen später. Ein Cron-Job, der die Purge-Funktionen nachts aufruft, ebenfalls. `pg_cron` liegt nicht in dieser Migration.
