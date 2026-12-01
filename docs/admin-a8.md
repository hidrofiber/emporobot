# Admin A8

Warteliste, Inserate-Prüfung, Nutzer und DSA-Meldungen im Bereich `/admin`. Lesen geht über RLS mit `is_admin()` (`aal2`). Schreiben geht nur über Funktionen, die dieselbe Transaktion ins `admin_audit_log` schreiben.

## Warteliste

`waitlist_signups` ist eine Sicht auf `waitlist` ohne Token-Hashes. `doi_state` ist `confirmed`, `pending` oder `expired` (Token abgelaufen). Direktes `DELETE` für Clients ist entzogen. Löschen läuft über `admin_delete_waitlist(id, reason)`.

Der CSV-Export wird im Browser gebaut (UTF-8, Formelzeichen entschärft). Der Antrag `waitlist.export` ist erst 24 Stunden nach `admin_request_confirmation` mit `admin_confirm_action` freigebbar.

## Inserate

Händler und Neukunden (Konto jünger als 30 Tage oder erstes Inserat) bleiben beim Veröffentlichen durch `authenticated` auf `paused` und bekommen eine offene Zeile in `listing_reviews` (`merchant` oder `new_customer`). Gemeldete Inserate bleiben online; `submit_content_report` legt den Grund `reported` an. Freigeben und Ablehnen: `admin_decide_listing`. Ablehnen verlangt eine Begründung und setzt den Status auf `hidden`.

## Nutzer

`account_states` hält `active`, `restricted`, `suspended` und den Zeitpunkt der Händler-Verifizierung. Rollen schreibt `admin_set_user_role`. Die letzte Inhaber-Rolle bleibt: `admin_set_account_state` lehnt `suspended` und `restricted` für den letzten `owner` mit `last_owner` ab, auch wenn ein anderes Admin-Konto aufruft. Der Selbstentzug von `owner` und `admin` endet mit `self_lockout`. Das eigene Konto kann sich nicht sperren und nicht löschen. Export und Löschen eines anderen Kontos warten 24 Stunden. Löschen ersetzt den Anzeigenamen durch `deleted` und blendet offene Inserate aus.

## Meldungen

`content_reports` speichert Notices. Status `open`, `review`, `closed`. Entscheiden: `admin_decide_report` mit Begründung. Beschwerdeweg und Transparenzbericht bleiben „Noch nicht verfügbar“ / „Not available yet“.

## Übersicht

Die Kacheln Registrierungen (7 Tage), Aktive Inserate, Anfragen (7 Tage), Warteliste und Offene Meldungen zählen die echten Tabellen. Leer ist 0. Protokoll, das Technik-Log und die Kacheln Fehler und System folgen in A9.
