# Warteliste mit Double-Opt-in

Dieser Schritt speichert eine Wartelisten-Anmeldung erst nach einer bestätigten E-Mail. Die Functions `waitlist-signup`, `waitlist-confirm` und `waitlist-unsubscribe` liegen unter `supabase/functions/`. Die Kernlogik liegt in `src/lib/waitlist/` und läuft in `npm test` ohne Deno und ohne Netz. Die Supabase-CLI bündelt die dünnen Einstiege mit esbuild.

Standardmäßig passiert nichts. Das Formular bleibt der bisherige Hinweis „Die Warteliste ist noch nicht verfügbar. Es werden keine Daten gespeichert.“, solange beim Build nicht beide Werte gesetzt sind:

- `NEXT_PUBLIC_WAITLIST_DOI_ENABLED=1`
- `NEXT_PUBLIC_SUPABASE_URL`

Die Function selbst bleibt aus, solange `WAITLIST_DOI_ENABLED` nicht genau `1` ist. Sie antwortet dann mit 503 und schreibt nichts. Zusätzlich geht eine Mail nur raus, wenn `WAITLIST_SMTP_ENABLED=1` ist und die SMTP-Werte in der Function-Umgebung stehen. Ohne diese Werte wird nichts gespeichert und nichts gesendet.

Erst aktivieren, wenn der Datenschutz-Text (PR A6) gemergt ist und `support@emporobot.com` live steht. Vorher nicht einschalten.

## signup

`POST` und `OPTIONS`. Erlaubte Origins: `https://emporobot.com`, `https://www.emporobot.com`, `https://hidrofiber.github.io`. Weitere Origins kommasepariert in `WAITLIST_ALLOWED_ORIGINS`. Ein `*` wird ignoriert.

Der Body darf höchstens 2048 Byte haben. Felder: `email`, `locale` (`de` oder `en`), `consent_accepted` (genau `true`), `consent_version`, `consent_text_sha256`. `company_url` ist das Honeypot. Ist es gefüllt, kommt `{ "ok": true }` und es wird weder gespeichert noch gesendet.

Die Einwilligung steht in `src/lib/waitlist/consent.ts`, Fassung `2026-11-30`, Deutsch und Englisch. Gespeichert wird SHA-256 dieses Textes, nicht der Text selbst. Ein abweichender Hash wird abgelehnt.

Die Antwort auf eine gültige Anfrage ist immer `{ "ok": true }` mit Status 200: neue Adresse, schon bestätigt, abgemeldet oder innerhalb von 24 Stunden schon angeschrieben. Die Antwort enthält die Adresse nicht.

Pro Adresse höchstens eine Mail in 24 Stunden (`confirm_sent_at`). Höchstens 50 Mails pro Stunde insgesamt. Darüber 503, ebenfalls ohne die Adresse.

Das Bestätigungs-Token sind 32 zufällige Byte. Gespeichert wird nur `sha256` als Hex, 48 Stunden in `confirm_token_expires_at`. Das Abmelde-Token wird genauso nur als Hash gespeichert. Der Klartext steht nur im Link der Mail.

Links:

- `${SITE_URL}/${locale}/waitlist/confirm/?token=...`
- `${SITE_URL}/${locale}/waitlist/unsubscribe/?token=...`

`SITE_URL` ohne Slash am Ende. Für GitHub Pages den Pfad mitgeben, zum Beispiel `https://hidrofiber.github.io/emporobot`. Für die Domain `https://emporobot.com`.

## confirm und unsubscribe

`POST` mit `{ "token": "..." }`, Body höchstens 1024 Byte, gleiche Origins. Confirm sucht den Hash, nur bei `status = pending` und noch nicht abgelaufen. Danach ist der Status `confirmed`, `confirmed_at` ist gesetzt, Hash und Ablauf sind leer. Ein zweites Mal und ein abgelaufener Link antworten beide `{ "ok": false }`, ohne den Grund zu unterscheiden.

Unsubscribe löscht die Zeile sofort. Die E-Mail ist danach weg. Die Antwort ist `{ "ok": true }`, auch wenn der Link schon verbraucht war.

## Aufbewahrung

`public.purge_waitlist_unconfirmed()` löscht Zeilen mit `status = pending`, deren `coalesce(consent_at, created_at)` älter als 7 Tage ist. Damit fallen unbestätigte Anmeldungen und alte Zeilen ohne Einwilligung weg. Bestätigte Zeilen bleiben. Alte Zeilen ohne Einwilligung werden nie angeschrieben. Die Funktion ist `security definer` mit leerem `search_path` und nur für `service_role` ausführbar. Ein Zeitplan kommt später, nicht in diesem Schritt.

Anon und authenticated dürfen nicht mehr direkt einfügen. Die Policy `waitlist_insert` ist weg. Lesen und Löschen geht nur für `authenticated` mit `is_admin()` und damit nur bei `aal2`. Schreiben geht nur über die Service-Rolle.

## SMTP

Nur IONOS, nur SMTPS auf Port 465. Port 25 und 587 werden nicht geöffnet. Kein Brevo, kein Resend.

- Host: `smtp.ionos.de`
- Port: `465`
- Absender: `support@emporobot.com`

Die Function spricht das Protokoll über `Deno.connectTls`. Der Test prüft dasselbe Protokoll gegen einen Mock, ohne Netz.

## Secrets

Nur in der Function-Umgebung, nie im Repo, nie im Browser, nie im Client-Bundle:

- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `WAITLIST_DOI_ENABLED` (`1` zum Einschalten)
- `WAITLIST_SMTP_ENABLED` (`1` zum Senden)
- `SMTP_HOST` (`smtp.ionos.de`)
- `SMTP_PORT` (`465`)
- `SMTP_USER` (das Postfach `support@emporobot.com`)
- `SMTP_PASS`
- `SITE_URL`
- optional `WAITLIST_ALLOWED_ORIGINS`

`supabase/config.toml` setzt `verify_jwt = false`, weil das statische Formular kein JWT hat. Der Service-Role-Key bleibt serverseitig. Deploy und das Setzen der Secrets macht der Betrieb, nicht dieser Schritt. Nicht gegen das Live-Projekt und nicht gegen echtes SMTP testen.

## Browser

Das Formular ruft `/functions/v1/waitlist-signup` auf, wenn das öffentliche Flag an ist. Es gibt kein `insert` in `waitlist` mehr aus dem Client. Die Seiten `/de/waitlist/confirm/`, `/en/waitlist/confirm/`, `/de/waitlist/unsubscribe/` und `/en/waitlist/unsubscribe/` sind `noindex` und stehen nicht in `sitemap.ts`. Sie lesen `?token=` im Browser und posten an die Function, aber nur wenn `NEXT_PUBLIC_SUPABASE_URL` gesetzt ist. Sonst steht ein Hinweis, dass nichts gespeichert wird. Der Link zur Startseite geht über `getBasePath()`, damit er auf Pages unter `/emporobot` und auf IONOS an der Wurzel stimmt.

## Tests

```bash
npm test
npm run db:test
```

PGlite prüft den Entzug des Inserts, Lesen und Löschen nur für Admin mit `aal2`, und das Löschen unbestätigter sowie einwilligungsloser Zeilen nach 7 Tagen. Die Unit-Tests prüfen Validierung, Honeypot, Einwilligungs-Hash, 24-Stunden-Sperre, das Stundenlimit, die gleiche Antwort für bekannte und neue Adressen, dass der Klartext nicht in der Zeile landet, die einmalige Bestätigung, den Ablauf nach 48 Stunden, das sofortige Löschen und das SMTPS-Protokoll gegen einen Mock.
