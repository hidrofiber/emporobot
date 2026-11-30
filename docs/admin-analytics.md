# Besucher-Analyse

Dieser Schritt legt Salt, Rohereignisse, Tages-Summen und Tages-Funnels an. Es gibt keine Oberfläche, keine Edge Function und keinen Cron-Job. Lesen der Summen darf, wer `is_admin()` erfüllt, also eine Admin-Rolle und eine Sitzung `aal2`. Siehe `docs/admin-roles.md`.

Die IP wird nie gespeichert. Es gibt keine IP-Spalte und keine E-Mail-Spalte. `visitor_hash` ist der Hash, den der spätere Tracker serverseitig aus Tages-Salt, IP und User-Agent bildet (zum Beispiel 64 Hex-Zeichen SHA-256) und nur als Text ablegt.

## analytics_salt

Spalten: `day` (Primärschlüssel), `salt` (nicht leer), `created_at`. Höchstens ein Salt pro Tag.

`anon` und `authenticated` haben keinen Zugriff, auch nicht mit `aal2`. Keine Policy. Lesen und Schreiben bleibt der Datenbankrolle `service_role` und den Funktionen hier vorbehalten.

`rotate_analytics_salt(p_day date default current_date)` legt den Salt für `p_day` an, wenn er fehlt, löscht Salts mit `day < p_day` und gibt den Salt von `p_day` zurück. Ein zweiter Aufruf am selben Tag ändert ihn nicht.

`pgcrypto` und `gen_random_bytes` gibt es in PGlite nicht, und auf Supabase liegt die Extension im Schema `extensions`. Die Funktion nimmt deshalb zwei `gen_random_uuid()` als `bytea` (`uuid_send`), 32 Byte, und `encode(..., 'hex')`. Das sind Funktionen aus `pg_catalog`. Dieselbe Anweisung läuft in PGlite und auf Supabase, auch bei leerem `search_path`. Der Salt ist 64 Hex-Zeichen.

## analytics_events

Rohdaten, höchstens 48 Stunden. Spalten: `id`, `day`, `ts`, `visitor_hash` (nicht leer), `event`, `path` (nicht leer), `referrer_host`, `utm_source`, `utm_medium`, `utm_campaign`, `country` (ISO-2 wie `DE` oder null), `device` (`mobile`, `tablet`, `desktop`, `unknown`), `locale`, `search_term` (null oder höchstens 50 Zeichen).

`event` ist eines von `pageview`, `search`, `waitlist_view`, `waitlist_submit`, `waitlist_confirmed`, `listing_view`, `listing_create_start`, `listing_published`.

Indizes: `(day, visitor_hash)`, `day`, `ts`.

Kein Client-Zugriff, auch nicht für Admins. Keine Policy.

`record_analytics_event(visitor_hash, event, path, referrer_host, utm_source, utm_medium, utm_campaign, country, device, locale, search_term)` schreibt eine Zeile für `current_date` und gibt `true` zurück. `device` fällt auf `unknown`, leere optionale Texte werden null, `country` wird großgeschrieben. Ein Ländercode, der kein ISO-2 ist, wird null, das Ereignis bleibt. Sind für `(current_date, visitor_hash)` schon 300 Zeilen da, gibt die Funktion `false` zurück und schreibt nichts.

`search_term` wird beschnitten, kleingeschrieben, und Folgen von Leerzeichen werden ein Leerzeichen. Danach höchstens 50 Zeichen. Ein Begriff mit `@` oder mit mindestens 5 Ziffern wird null. Das Ereignis bleibt.

## analytics_daily

Tages-Summen, 24 Monate. Primärschlüssel `(day, dimension, value)`. `dimension` ist `total`, `path`, `referrer_host`, `utm_source`, `utm_medium`, `utm_campaign`, `country`, `device`, `locale` oder `search_term`. `pageviews` und `visitors` sind mindestens 0.

`authenticated` darf nur lesen, und nur Zeilen, wenn `is_admin()` wahr ist. Einfügen, ändern und löschen ist für Clients nicht erlaubt. `anon` hat keinen Zugriff.

`aggregate_analytics(p_day)` löscht die Summen und Funnels von `p_day` und schreibt sie neu. Ein zweiter Aufruf mit denselben Rohdaten ergibt dieselben Zeilen. Gezählt werden Ereignisse mit `event = 'pageview'`: `pageviews` ist die Anzahl, `visitors` die eindeutigen `visitor_hash`. `dimension = 'total'` hat den Wert `all`. Leere Werte erzeugen keine Zeile. `dimension = 'search_term'` zählt `event = 'search'`. `pageviews` ist dort die Anzahl der Suchen. Ein Begriff kommt nur vor, wenn er an `p_day` mindestens zweimal vorkommt.

## analytics_funnel_daily

Tages-Funnels, 24 Monate. Primärschlüssel `(day, funnel, step)`. `funnel` ist `waitlist` oder `listing`. `step` gehört zum Funnel: `waitlist_view`, `waitlist_submit`, `waitlist_confirmed` bzw. `listing_view`, `listing_create_start`, `listing_published`. `visitors` ist mindestens 0.

Lesen wie bei den Tages-Summen: nur `authenticated` mit `is_admin()`. Clients schreiben nicht.

`aggregate_analytics(p_day)` setzt `visitors` auf die eindeutigen `visitor_hash` je Schritt. Ein Schritt ohne Treffer an diesem Tag bekommt keine Zeile.

## purge_analytics

`purge_analytics()` gibt `jsonb` mit den Schlüsseln `events`, `salts`, `daily` und `funnels` zurück, jeweils die Anzahl gelöschter Zeilen.

- `analytics_events` mit `ts < now() - interval '48 hours'`
- `analytics_salt` mit `day < current_date`
- `analytics_daily` und `analytics_funnel_daily` mit `day < (current_date - interval '24 months')::date`

Eine Zeile, die genau auf der Grenze liegt, bleibt. Die Fristen sind die technische Vorgabe aus dem Technikplan. Die rechtliche Prüfung steht noch aus.

Alle vier Funktionen sind `security definer` mit leerem `search_path`. Ausführen dürfen die Datenbankrolle `service_role` und der Besitzer der Funktion. `anon` und `authenticated` nicht, auch nicht mit `aal2`.

## Noch nicht in diesem Schritt

Der Beacon, der den Hash bildet und `record_analytics_event` aufruft, steht in `docs/admin-tracking.md`. Er ist standardmäßig aus. Ein Cron-Job, der Salt, Aggregation und Purge nachts aufruft, kommt später. `pg_cron` liegt nicht in dieser Migration. Die Oberfläche liest die Summen noch nicht.
