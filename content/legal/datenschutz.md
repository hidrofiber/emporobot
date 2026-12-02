# Datenschutzerklärung

<!--
> **Entwurf v4 (prüfungsreif), Stand 02.12.2026. Nicht ohne anwaltliche Prüfung als endgültig veröffentlichen.** Keine Rechtsberatung. Grundlage: Hidros Entscheidungen vom 29.11.2026, Felix' `technik-vorschlag-datenschutz.md` und `supabase-pruefung.md`, QA zu PR #7 und der Live-Stand nach PR #10 (Commit f8e1557, 30.11.2026). Ergänzung vom 01.12.2026: cookielose Reichweitenanalyse, Warteliste mit Double-Opt-in, Fehler-Log und Protokoll administrativer Aktionen, jeweils nach dem umgesetzten Code. Ergänzung vom 02.12.2026: Konto mit E-Mail und Passwort sowie Google, Konto-Mails und Kaufanfragen über IONOS, Bildaufbereitung im Browser, Kontolöschung und Meldungen nach dem umgesetzten Code. Abschnitte sind markiert: **[Phase A]** = statische Ausgabe über GitHub Pages, **[Phase B]** = Marktplatz mit Supabase (Frankfurt), **[Später]** = geplante Funktionen. Vor jeder Veröffentlichung nur die tatsächlich aktiven Verarbeitungen stehen lassen. Platzhalter `[…]` siehe `liste-platzhalter.md`. **⚖️ PRÜFEN** = anwaltlich prüfen lassen.
-->

Stand: 02.12.2026

## 1. Verantwortlicher

Verantwortlich im Sinne der Datenschutz-Grundverordnung (DSGVO) ist:

Hidro Youssef<!-- [OPTIONAL: „Emporobot“] --><br>
Einzelunternehmer<br>
Waldburgstr. 32<br>
53177 Bonn<br>
Deutschland<br>
E-Mail: support@emporobot.com

**Datenschutzbeauftragter:** Ein Datenschutzbeauftragter ist derzeit nicht benannt, da die Voraussetzungen des Art. 37 DSGVO und des § 38 BDSG (in der Regel mindestens 20 Personen, die ständig mit der automatisierten Verarbeitung personenbezogener Daten beschäftigt sind) nicht vorliegen. <!-- *(⚖️ PRÜFEN: Mit wachsendem Marktplatz, insbesondere bei umfangreicher Verifizierung gewerblicher Verkäufer, erneut bewerten.)* -->

## 2. Überblick

Emporobot ist ein weltweiter Online-Marktplatz für neue und gebrauchte Roboter. Wir verarbeiten personenbezogene Daten nur, soweit dies für die Bereitstellung der Website und des Marktplatzes, zur Erfüllung gesetzlicher Pflichten oder mit Ihrer Einwilligung erforderlich ist.

- Wir setzen **keine** Analyse-, Tracking- oder Werbe-Cookies ein.
- Eine eigene Reichweitenanalyse ohne Cookies, ohne lokalen Speicher und ohne Speicherung von IP-Adressen betreiben wir nur, wenn wir sie einschalten (Abschnitt 6c). Auf den Seiten unter `/admin` ist sie aus.
- Wir binden **keine** Schriftarten oder Skripte von Drittanbietern wie Google Fonts oder Google reCAPTCHA ein.
- Sofern künftig Partnerangebote angezeigt werden, können auch Klicks darauf über eine eigene Weiterleitung, ohne Cookies und ohne Partner-Pixel, verarbeitet werden; derzeit werden keine Partnerangebote angezeigt (siehe Abschnitt 12).
- Unsere Datenbank, die Anmeldung und die Bildspeicherung liegen in einem Rechenzentrum in **Frankfurt am Main**<!-- (Phase B) -->.

## 3. Rechtsgrundlagen

- **Art. 6 Abs. 1 lit. a DSGVO** – Einwilligung (z. B. Warteliste) <!-- künftig etwaige Partner-Pixel -->
- **Art. 6 Abs. 1 lit. b DSGVO** – Vertrag bzw. vorvertragliche Maßnahmen (z. B. Nutzerkonto, Social Login, Marktplatz-Funktionen)
- **Art. 6 Abs. 1 lit. c DSGVO** – rechtliche Verpflichtung (z. B. Digital Services Act, Steuer- und Handelsrecht)
- **Art. 6 Abs. 1 lit. f DSGVO** – berechtigte Interessen (z. B. sicherer Betrieb, Reichweitenmessung, Fehlerdiagnose, Nachvollziehbarkeit administrativer Aktionen, Spam- und Missbrauchsabwehr) <!-- Abrechnung von Partnerprovisionen -->
- **§ 25 Abs. 1 TDDDG** – Einwilligung für nicht erforderliche Zugriffe auf Ihr Endgerät
- **§ 25 Abs. 2 Nr. 2 TDDDG** – Speichern von Informationen auf Ihrem Endgerät, soweit unbedingt erforderlich

## 4. Hosting und Infrastruktur

### 4.1 Statische Ausgabe über GitHub Pages

Eine statische Ausgabe der Oberfläche kann über GitHub Pages bereitgestellt werden. Anbieter: GitHub, Inc., 88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, USA. Der Marktplatz unter emporobot.com wird davon getrennt in Abschnitt 4.3 beschrieben.

Beim Aufruf einer GitHub-Pages-Seite **protokolliert und speichert GitHub die IP-Adresse der Besucherinnen und Besucher zu Sicherheitszwecken**, unabhängig davon, ob Sie bei GitHub angemeldet sind. Zusätzlich verarbeitet GitHub technisch notwendige Verbindungsdaten (Datum und Uhrzeit, aufgerufene Seite, Browser-Informationen), um die Seite auszuliefern. Wie lange GitHub diese Protokolle aufbewahrt, ist in der GitHub-Dokumentation nicht angegeben; die Speicherdauer liegt bei GitHub. Wir selbst erhalten diese Protokolle nicht.

- Rechtsgrundlage: Art. 6 Abs. 1 lit. f DSGVO (berechtigtes Interesse an einer zuverlässigen, kostenlosen Bereitstellung der statischen Ausgabe).
- Drittlandübermittlung: GitHub kann diese Daten in den USA verarbeiten. GitHub, Inc. ist (über Microsoft) nach dem EU-U.S. Data Privacy Framework zertifiziert (Angemessenheitsbeschluss der EU-Kommission vom 10.07.2023, Art. 45 DSGVO). <!-- *(⚖️ PRÜFEN: Zertifizierungsstatus vor Veröffentlichung auf dataprivacyframework.gov bestätigen.)* -->
- Cookies: GitHub setzt beim Abruf der statischen Ausgabe keine Cookies (geprüft am 30.11.2026 ohne GitHub-Anmeldung). Diese Ausgabe lädt keine Inhalte von Drittanbietern. Sie setzt selbst keine Cookies; zum lokalen Speicher für die Darstellung siehe Abschnitt 6, für die Sitzung Abschnitt 6b.
- Datenschutzhinweise von GitHub: https://docs.github.com/de/site-policy/privacy-policies/github-general-privacy-statement
<!-- *(⚖️ PRÜFEN: Ob für ein kostenloses, öffentliches Repository ein Auftragsverarbeitungsvertrag mit GitHub zu Pages-Besucherdaten besteht oder GitHub hier als eigener Verantwortlicher darzustellen ist.)* -->

Auf dem Marktplatz unter emporobot.com speichern wir Konten, Inserate, Kaufanfragen und Meldungen, wie in den Abschnitten 10, 13 und 14 beschrieben. Die statische Ausgabe über GitHub Pages zeigt ohne angebundene Datenbank nur einen als Beispieldaten gekennzeichneten Beispielkatalog; dieses Formular speichert und versendet dann nichts. Ein gesonderter Beispielkatalog ist auch sonst als Beispieldaten gekennzeichnet und ist kein Angebot. Die Warteliste speichert nur, wenn wir sie einschalten: dann E-Mail-Adresse, Sprache und die Einwilligung bei Supabase, wirksam erst nach Bestätigung (Abschnitt 7 und Abschnitt 4.2). Solange sie aus ist, speichert das Formular nichts. Die Anmeldung erfolgt mit E-Mail und Passwort und zusätzlich mit Google (Abschnitte 10 und 11); die Sitzung liegt im localStorage des Browsers, nicht in Cookies (Abschnitt 6b). Die Reichweitenanalyse und das Fehler-Log laufen nur, wenn wir sie einschalten, und nicht auf `/admin` (Abschnitt 6c und Abschnitt 8a).

### 4.2 Datenbank, Anmeldung und Dateispeicher: Supabase (Frankfurt)

> Entwurf – noch nicht rechtlich geprüft

Für die Authentifizierung (Supabase Auth) und die Datenbank (PostgreSQL) nutzen wir Supabase als Auftragsverarbeiter nach Art. 28 DSGVO. Den Dateispeicher (Supabase Storage) betreiben wir über denselben Anbieter. Anbieter ist **Supabase Inc.**

- **Speicherort:** Die Server stehen in **Frankfurt am Main** (Amazon Web Services, Region `eu-central-1`). Dort liegen die Datenbank, die Anmeldedaten und die gespeicherten Dateien. Supabase erstellt nach eigenen Angaben Datensicherungen.
- **Auftragsverarbeitung:** Supabase verarbeitet diese Daten in unserem Auftrag (Art. 28 DSGVO).
- **Drittlandbezug:** Ob personenbezogene Daten in ein Land außerhalb des EWR gelangen und auf welcher Grundlage das zulässig wäre, ist noch nicht geprüft. Eine Übermittlungsgrundlage stellen wir hier nicht als vereinbart dar. <!-- *(⚖️ PRÜFEN: Supabase Inc. sitzt in den USA; Grundlage z. B. Standardvertragsklauseln nach Art. 46 Abs. 2 lit. c DSGVO – zu prüfen, nicht als Tatsache festgestellt.)* -->
- Liste der Unterauftragsverarbeiter: https://supabase.com/legal/customer-resources/subprocessor-list
- Datenschutzhinweise von Supabase: https://supabase.com/privacy

### 4.3 Server für die Web-Anwendung

<!-- [Phase B, Platzhalter] -->
<!-- [NOCH OFFEN – erst einsetzen, wenn der Host für die Server-Teile der Web-Anwendung feststeht.] -->

Die Web-Anwendung (Seitenauslieferung, Anmelde-Rückleitung, Bild-Upload, Weiterleitungen zu künftigen Partnerangeboten) läuft bei IONOS SE, Elgendorfer Str. 57, 56410 Montabaur, Deutschland. Auftragsverarbeitung nach Art. 28 DSGVO. Dabei werden Server-Logdateien erstellt: IP-Adresse, Datum und Uhrzeit, angeforderte URL, HTTP-Statuscode, übertragene Datenmenge, Referrer, Browser und Betriebssystem.

- Zweck: Auslieferung der Website, Fehleranalyse, Abwehr von Angriffen.
- Rechtsgrundlage: Art. 6 Abs. 1 lit. f DSGVO.
- Speicherdauer: **14 Tage**, danach Löschung oder Anonymisierung, es sei denn, ein konkreter Sicherheitsvorfall erfordert eine längere Aufbewahrung.

<!--
### 4.4 [Phase B, Platzhalter] Weiteres Content Delivery Network

[NOCH OFFEN – nur einsetzen, wenn zusätzlich zum Supabase-Storage-CDN ein eigenes CDN gewählt wird.] Anbieter: [CDN-ANBIETER]. Verarbeitet IP-Adresse und Verbindungsdaten weltweit. Rechtsgrundlage: Art. 6 Abs. 1 lit. f DSGVO; Auftragsverarbeitung nach Art. 28 DSGVO; [Drittlandgrundlage]. *(⚖️ PRÜFEN bei Auswahl.)*
-->

## 5. Schriftarten

Wir verwenden die Schriftarten „Space Grotesk“ und „IBM Plex Sans“ (SIL Open Font License). Sie werden zusammen mit unserer Website ausgeliefert. Es findet keine Verbindung zu Google oder anderen Schriftanbietern statt.

## 6. Cookies und Speicherung auf Ihrem Endgerät (§ 25 TDDDG)

Wir speichern nur Informationen auf Ihrem Endgerät oder lesen sie aus, wenn dies für einen von Ihnen ausdrücklich gewünschten Dienst unbedingt erforderlich ist (§ 25 Abs. 2 Nr. 2 TDDDG). Dafür ist keine Einwilligung erforderlich. Analyse-, Marketing- oder Tracking-Cookies verwenden wir nicht; deshalb zeigen wir kein Einwilligungsbanner. Die Reichweitenanalyse (Abschnitt 6c) und das Fehler-Log (Abschnitt 8a) verwenden weder Cookies noch `localStorage` oder `sessionStorage`.

**Lokaler Speicher:**

| Name | Art | Zweck | Speicherdauer |
| --- | --- | --- | --- |
| `emporobot-theme` | Lokaler Speicher Ihres Browsers (localStorage), kein Cookie | Merkt sich die von Ihnen gewählte Darstellung (hell, dunkel oder wie im System). Wird **nur angelegt, wenn Sie die Darstellung aktiv umstellen**. Enthält nur den Wert „light“, „dark“ bzw. „system“, keine Kennung. Der Wert wird nicht an uns oder Dritte übertragen. | Bis Sie die Einstellung ändern oder die Website-Daten in Ihrem Browser löschen |

Die Sprache steht in der Adresse (`/de`, `/en`); dafür setzen wir kein Cookie. <!-- *(⚖️ PRÜFEN: Einordnung des Theme-Speichers als „unbedingt erforderlich“ für den vom Nutzer gewünschten Dienst nach § 25 Abs. 2 Nr. 2 TDDDG.)* -->

Anmeldedaten der Sitzung speichern wir nicht in Cookies, sondern im localStorage (Abschnitt 6b).

Sprache und Anzeigewährung speichern wir in Ihrem Nutzerprofil bzw. in der Adresse, nicht in Cookies. Sollten wir künftig einwilligungspflichtige Dienste einsetzen (z. B. Partner-Pixel, Abschnitt 12), holen wir vorher Ihre Einwilligung ein und passen diese Erklärung an. <!-- *(⚖️ PRÜFEN: Tatsächliche Cookie-Liste vor Go-live gegen die gebaute App abgleichen.)* -->

## 6a. Suche und Filter

Suchbegriffe und Filter (z. B. Kategorie, Zustand, Hersteller, Preis, Traglast, Versand, Sortierung, Seite) werden **in der Adresse der Suchseite** gespeichert (z. B. `/de/suche?q=greifer&zustand=gut`). Auf dem Marktplatz laden wir veröffentlichte Inserate aus der Datenbank in Ihren Browser und wenden Suche und Filter dort an. Den Suchbegriff senden wir nicht als Datenbankabfrage. Dafür setzen wir weder Cookies noch lokalen Speicher ein. Beim Wechsel der Sprache bleiben Suchbegriff und Filter in der Adresse erhalten. Ein gesonderter Beispielkatalog ist als Beispieldaten gekennzeichnet und ist kein Angebot.

Ist die Reichweitenanalyse eingeschaltet (Abschnitt 6c), kann der Suchbegriff zusätzlich als Ereignis gespeichert werden. Vor dem Speichern filtern wir ihn gegen personenbezogene Angaben. Die Filterwerte speichern wir in dieser Messung nicht.

Wenn Sie eine Suchadresse direkt aufrufen, neu laden, als Lesezeichen speichern oder teilen, ist sie Teil der Anfrage an den Server und kann dort in den Protokollen erscheinen (bei der statischen Ausgabe bei GitHub, Abschnitt 4.1; auf dem Marktplatz beim App-Host, Abschnitt 4.3). Geben Sie deshalb bitte keine personenbezogenen Daten in das Suchfeld ein. Rechtsgrundlage: Art. 6 Abs. 1 lit. f DSGVO (nutzerfreundliche, teilbare Suche).

## 6b. Sitzung nach der Anmeldung

> Entwurf – noch nicht rechtlich geprüft

Nach der Anmeldung beendet die App die Sitzung in Ihrem Browser nach höchstens 7 Tagen. Das prüft die Seite auf Ihrem Gerät. Es ist keine Laufzeitbegrenzung beim Anbieter.

Dafür speichern wir technisch notwendige Anmeldedaten im localStorage des Browsers: das Sitzungs-Token und den Anmeldezeitpunkt (§ 25 Abs. 2 Nr. 2 TDDDG, technisch erforderlich). Cookies setzen wir dafür nicht. Beim Abmelden löschen wir diese Daten.

| Name | Art | Zweck | Speicherdauer |
| --- | --- | --- | --- |
| `sb-nnejmawswuyllkzdxnik-auth-token` (bei großen Werten aufgeteilt in `.0`, `.1` …) | localStorage, kein Cookie | Sitzungs-Token der Anmeldung (Supabase Auth) | höchstens **7 Tage**, danach Beendigung im Browser; Löschung beim Abmelden |
| `emporobot-signed-in-at` | localStorage, kein Cookie | Anmeldezeitpunkt, an dem die Frist von höchstens 7 Tagen beginnt | höchstens **7 Tage**; Löschung beim Abmelden |
| `sb-nnejmawswuyllkzdxnik-auth-token-code-verifier` (und Varianten mit `-flow-…`) | localStorage, kein Cookie | Sicherheitswert nur während der Anmeldung mit Google (PKCE) | nur während des Anmeldevorgangs, danach gelöscht |

## 6c. Cookielose Nutzungs- und Reichweitenanalyse

> Entwurf – noch nicht rechtlich geprüft

Wir messen die Nutzung der Website selbst. Es ist kein Tracking durch einen Drittanbieter. Die Messung ist aus, bis wir sie einschalten. Solange sie aus ist, sendet der Browser nichts. Auf den Administrationsseiten ist sie ebenfalls aus: `/admin`, `/de/admin` und `/en/admin`, auch mit einem vorangestellten Pfad der statischen Ausgabe und mit einem Schrägstrich am Ende.

Die Messung setzt **keine Cookies**, schreibt nichts in `localStorage` oder `sessionStorage` und speichert **keine IP-Adresse**.

**Erfasste Angaben**, sobald die Messung eingeschaltet ist. Seitenaufrufe sendet der Browser dann von selbst. Suchbegriffe und Funnel-Schritte nur, wenn die jeweilige Seite dieses Ereignis meldet:

- die aufgerufene Seite bzw. der Pfad
- die Herkunft: nur der Hostname der zuvor besuchten Website, ohne Pfad und ohne Parameter. Unsere eigenen Adressen (`emporobot.com`, `www.emporobot.com` und die statische Ausgabe auf GitHub Pages) zählen dabei nicht als Herkunft
- Kampagnenparameter aus der Adresse (`utm_source`, `utm_medium`, `utm_campaign`), sofern sie vorhanden sind. Werte mit einem @-Zeichen übernehmen wir nicht
- das Land als zweistelliger Ländercode. Den Code ermitteln wir im Arbeitsspeicher: öffentliche IPv4-Adressen schlagen wir in einer lokal mitgelieferten Tabelle nach (DB-IP Country Lite, nur IPv4, „IP Geolocation by DB-IP“, https://db-ip.com, Lizenz CC BY 4.0, https://creativecommons.org/licenses/by/4.0/). Beim Aufruf wird die Tabelle nicht aus dem Internet nachgeladen. Fehlt eine öffentliche IPv4-Adresse, ist sie privat, IPv6 oder nicht in der Tabelle, nutzen wir die Zeitzone des Browsers (IANA-Zeitzonendatenbank). Gespeichert wird nur der Ländercode oder nichts. Die Zeitzone selbst speichern wir nicht
- der grobe Gerätetyp: Mobilgerät, Tablet, Desktop oder unbekannt. Abgeleitet aus dem User-Agent, hilfsweise aus der Fensterbreite. User-Agent und Fensterbreite speichern wir nicht
- die Sprache der Seite
- interne Suchbegriffe, nur beim Suchereignis. Begriffe mit einem @-Zeichen oder mit mindestens fünf Ziffern verwerfen wir, damit keine E-Mail-Adressen und keine langen Nummern stehen bleiben. Der übrige Begriff wird gekürzt, kleingeschrieben und auf höchstens 50 Zeichen begrenzt
- zusammengefasste Funnel-Schritte der Warteliste (Anzeige, Eintragung, Bestätigung) und des Inserats (Anzeige, Beginn der Erstellung, Veröffentlichung)

**Pseudonyme Zählung:** Im Arbeitsspeicher der Edge Function bilden wir einen SHA-256-Hash aus einem täglich rotierenden Salt, der IP-Adresse und dem User-Agent. Der Salt wechselt je UTC-Tag; ältere Salts werden gelöscht. Der Salt ist ein Zufallswert ohne Personenbezug. Die IP-Adresse wird nicht in die Datenbank geschrieben und nicht protokolliert. Gespeichert wird der Hash, und nur zusammen mit dem Rohereignis. Bekannte automatisierte Abrufe speichern wir nicht. Die Annahme der Seitenaufrufe läuft über die Funktion `track`.

**Rechtsgrundlage:** Art. 6 Abs. 1 lit. f DSGVO, unser berechtigtes Interesse am Betrieb der Website, an der Reichweitenmessung und an der Verbesserung des Angebots. Für diese Messung speichern oder lesen wir nichts auf Ihrem Endgerät.

**Speicherfristen:**

- Rohereignisse höchstens 48 Stunden nach dem Zeitpunkt des Ereignisses, danach Löschung.
- Tagessummen und Tages-Funnels 24 Monate. Suchbegriffe erscheinen in den Tagessummen erst ab mindestens zwei Treffern desselben Begriffs an diesem Tag. Andere Ausprägungen (Pfad, Herkunft, Kampagnenparameter, Land, Gerätetyp, Sprache, Gesamtsumme) und die Funnel-Schritte werden als Zählwerte geführt; eine Ausprägung ohne Treffer an diesem Tag wird nicht angelegt. Die Tagessummen zählen Seitenaufrufe und eindeutige pseudonyme Hashes. Bei Suchbegriffen zählen sie die Suchen. Die Funnels zählen eindeutige pseudonyme Hashes je Schritt.

**Ort der Verarbeitung:** Supabase in der EU-Region Frankfurt am Main (`eu-central-1`), Auftragsverarbeitung nach Art. 28 DSGVO (Abschnitt 4.2).

## 7. Warteliste

> Entwurf – noch nicht rechtlich geprüft

Sie können sich freiwillig in die Warteliste eintragen, um über den Start von Emporobot informiert zu werden. Wir nutzen dafür keinen externen Newsletter-Dienst. Solange Anmeldung und Mailversand nicht eingeschaltet sind, speichert das Formular nichts und es geht keine E-Mail hinaus.

**Verarbeitete Daten:** E-Mail-Adresse und die gewählte Sprache (`de` oder `en`).

**Zweck:** Benachrichtigung über den Start von Emporobot.

**Rechtsgrundlage:** Ihre Einwilligung, Art. 6 Abs. 1 lit. a DSGVO. Ohne diese Einwilligung legen wir keinen Eintrag an.

**Dokumentation der Einwilligung:** Wir speichern den Zeitpunkt, die Fassung des Hinweistextes (Versionskennzeichen und Prüfsumme des angezeigten Wortlauts, nicht den Wortlaut noch einmal im Klartext) und den Status. Der Status ist unbestätigt oder bestätigt. Die Abmeldung löscht den Eintrag.

**Double-Opt-in:** Nach der Eintragung senden wir eine Bestätigungs-E-Mail mit einem einmaligen Link. Die Anmeldung wird erst wirksam, wenn Sie diesen Link bestätigen. Der Link gilt 48 Stunden und kann nur einmal verwendet werden. Wir speichern nur einen Hash des Links, nicht den Link im Klartext. Dieselbe E-Mail enthält einen Abmeldelink.

**Versand:** Die E-Mail geht über IONOS SE, Elgendorfer Str. 57, 56410 Montabaur, Deutschland. Absender ist support@emporobot.com. Die Übertragung läuft verschlüsselt über SMTPS. Einen anderen Versanddienst nutzen wir dafür nicht. Eintragung, Bestätigung und Abmeldung laufen über die Funktionen `waitlist-signup`, `waitlist-confirm` und `waitlist-unsubscribe`.

**Widerruf und Abmeldung:** Sie können die Einwilligung jederzeit mit Wirkung für die Zukunft widerrufen. Dafür reicht der Abmeldelink in der E-Mail oder eine Nachricht an support@emporobot.com (Abschnitt 1). Der Abmeldelink löscht den Eintrag. Die Rechtmäßigkeit der Verarbeitung bis zum Widerruf bleibt unberührt.

**Speicherfristen:** Unbestätigte Anmeldungen und eventuelle Altdaten ohne Einwilligung löschen wir nach 7 Tagen. Maßgeblich ist der Zeitpunkt der Einwilligung oder, wenn keiner gespeichert ist, der Zeitpunkt der Eintragung. Solche Altdaten schreiben wir nicht an. Bestätigte Einträge bleiben gespeichert, bis Sie widerrufen oder sich abmelden oder der Zweck entfällt, also die Benachrichtigung zum Start nicht mehr erforderlich ist.

**Speicherort:** Supabase, Frankfurt am Main (Abschnitt 4.2). Eine IP-Adresse und einen User-Agent speichern wir bei der Warteliste nicht. Je Adresse senden wir höchstens eine Bestätigungsmail innerhalb von 24 Stunden. Darüber hinaus begrenzen wir die Zahl der Bestätigungsmails insgesamt pro Stunde. Dafür speichern wir keine IP-Adresse.

## 8. Schutz vor Spam und Missbrauch

Die Warteliste (Abschnitt 7) nimmt Eintragungen über unsere Serverfunktion entgegen, nicht durch ein direktes Schreiben aus dem Browser in die Datenbank. Dabei speichern wir keine IP-Adresse und keinen User-Agent.

- **Honeypot:** ein für Menschen unsichtbares Feld, das automatisierte Programme ausfüllen. Solche Einträge verwerfen wir. Es werden dabei keine zusätzlichen Daten erhoben.
- **Begrenzung nach IP-Adresse:** Eine Begrenzung von Anfragen anhand der IP-Adresse setzen wir derzeit nicht ein. Sofern wir künftig Anfragen über einen eigenen Server anhand der IP-Adresse begrenzen, zählen wir sie in einem kurzen Zeitfenster und verwerfen die dafür genutzte IP-Adresse danach wieder.
<!-- [OPTIONAL, nur falls aktiviert] Friendly Captcha: Bei erhöhtem Missbrauch setzen wir Friendly Captcha der Friendly Captcha GmbH, Am Anger 3–5, 82237 Wörthsee, Deutschland, ein. Ihr Browser löst dabei eine Rechenaufgabe; dazu werden IP-Adresse (zur Missbrauchserkennung) und technische Browserdaten an den Anbieter übertragen. Friendly Captcha setzt nach Angaben des Anbieters keine Cookies und kein Tracking ein. Wir nutzen den Server-Standort in der EU (Deutschland). Auftragsverarbeitung nach Art. 28 DSGVO. Datenschutzhinweise: https://friendlycaptcha.com/privacy/gdpr/ -->
- Google reCAPTCHA setzen wir **nicht** ein.

Rechtsgrundlage: Art. 6 Abs. 1 lit. f DSGVO (berechtigtes Interesse an der Abwehr von Spam, Missbrauch und Angriffen).

## 8a. Technisches Fehler-Log

> Entwurf – noch nicht rechtlich geprüft

Zur Fehlerdiagnose und für die Betriebssicherheit protokollieren wir technische Fehlermeldungen des Browsers. Das geschieht nur, wenn die Reichweitenanalyse eingeschaltet ist (Abschnitt 6c), und nicht auf den Administrationsseiten unter `/admin`. Die Annahme läuft über die Funktion `log-error`.

Gespeichert werden die Meldung, gekürzt auf höchstens 500 Zeichen, der betroffene Pfad, der Release-Stand, sofern er gesetzt ist, der Zeitpunkt des ersten und des letzten Auftretens, die Stufe (Warnung, Fehler oder schwerer Abbruch) und wie oft dieselbe Meldung an dem Tag vorkam. E-Mail-Adressen, die in der Meldung stehen, machen wir unkenntlich. Es gibt keine Spalte für eine IP-Adresse und keine Spalte für eine E-Mail-Adresse. Die IP-Adresse wird höchstens im Arbeitsspeicher genutzt, um die Zahl der Meldungen zu begrenzen, und nicht gespeichert.

Rechtsgrundlage: Art. 6 Abs. 1 lit. f DSGVO (berechtigtes Interesse an Fehlerdiagnose und Betriebssicherheit).

Speicherfrist: Löschung 30 Tage nach dem letzten Auftreten derselben Meldung.

Ort: Supabase, Frankfurt am Main (`eu-central-1`, Abschnitt 4.2).

## 8b. Protokoll administrativer Aktionen

> Entwurf – noch nicht rechtlich geprüft

Damit administrative Aktionen nachvollziehbar bleiben und das Angebot sicher betrieben werden kann, protokollieren wir solche Aktionen. Dieses Protokoll ist keine Besucherzählung.

Gespeichert werden der Zeitpunkt, die Kennung des handelnden Kontos, die Art der Anmeldung, die Aktion, die betroffene Tabelle, der betroffene Datensatz, der Stand davor und danach sowie eine Begründung, sofern eine angegeben ist. Wird das Konto gelöscht, entfällt die Kennung; die übrige Zeile bleibt. Der Stand davor und danach kann die personenbezogenen Daten enthalten, die die Aktion betraf. Eine IP-Adresse speichern wir in diesem Protokoll nicht.

Rechtsgrundlage: Art. 6 Abs. 1 lit. f DSGVO (berechtigtes Interesse an Nachvollziehbarkeit und Sicherheit).

Speicherfrist: 3 Jahre nach dem Zeitpunkt der Aktion, danach Löschung. Jüngere Einträge bleiben stehen.

Ort: Supabase, Frankfurt am Main (`eu-central-1`, Abschnitt 4.2).

## 9. Kontaktaufnahme

Wenn Sie uns per E-Mail oder Kontaktformular kontaktieren, verarbeiten wir Ihre Angaben (Name, E-Mail-Adresse, Inhalt der Nachricht) zur Bearbeitung Ihrer Anfrage. Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO, soweit die Anfrage mit einem Vertrag zusammenhängt, sonst Art. 6 Abs. 1 lit. f DSGVO. Wir löschen die Daten, wenn die Anfrage erledigt ist und keine gesetzlichen Aufbewahrungspflichten entgegenstehen. E-Mails, einschließlich der Wartelisten-Mails (Abschnitt 7), der Konto-Mails zur Bestätigung und zum Zurücksetzen des Passworts (Abschnitt 10) und der Benachrichtigung bei einer Kaufanfrage (Abschnitt 14), werden über IONOS SE, Elgendorfer Str. 57, 56410 Montabaur, Deutschland, verarbeitet. Absender ist support@emporobot.com.

## 10. Nutzerkonto und Anmeldung

Für das Einstellen von Inseraten und das Senden von Kaufanfragen ist ein Nutzerkonto erforderlich. Die Registrierung und die Anmeldung erfolgen mit E-Mail-Adresse und Passwort über **Supabase Auth** (Abschnitt 4.2). Zusätzlich können Sie sich mit Google anmelden (Abschnitt 11).

Wir verarbeiten dabei: E-Mail-Adresse, das Passwort nur als Hash bei Supabase Auth, Anzeigename, Kontotyp (privat oder Händler), Land, Sprache, bevorzugte Anzeigewährung und den Zeitpunkt der Registrierung. Bei Händlern zusätzlich, wenn Sie sie eintragen, Firmenname und USt-IdNr. Beides ist freiwillig. Straße, Telefonnummer, Ausweiskopie, Zahlungskonto und Handelsregister fragen wir im Profil nicht ab. Eine Stadt fragen wir im Profilformular nicht ab.

Das Passwort legen wir nicht im Klartext in unserer Anwendungsdatenbank ab. Supabase Auth speichert es nur als Hash.

Zur Bestätigung der E-Mail-Adresse und zum Zurücksetzen des Passworts versendet Supabase Auth eine E-Mail. Absender ist support@emporobot.com. Der Versand läuft über den SMTP-Dienst von IONOS SE, Elgendorfer Str. 57, 56410 Montabaur, Deutschland. Dieselbe Absenderadresse nutzen wir für die Warteliste (Abschnitt 7) und für die Benachrichtigung bei einer Kaufanfrage (Abschnitt 14).

Die App beendet die Sitzung in Ihrem Browser nach höchstens **7 Tagen** (Abschnitt 6b).

**Löschung des Kontos (Art. 17 DSGVO):** Im Konto können Sie die Löschung verlangen. Sie bestätigen dazu das Wort „LÖSCHEN“ und die Folgen. Die Funktion `delete-account` führt die Löschung dann aus. Das letzte Inhaber-Konto kann nicht gelöscht werden. Im Übrigen löschen wir die Fotos Ihrer Inserate im Dateispeicher, die Kaufanfragen, bei denen Sie Käufer sind oder die zu Ihren Inseraten gehören, Ihre Inserate, das Profil und das Auth-Konto. Meldungen löschen wir dabei nicht, sondern ersetzen Name und E-Mail-Adresse, wenn sie der E-Mail-Adresse des Kontos entsprechen (Abschnitt 13). Eine zusätzliche Karenzfrist nach der Löschung ist nicht eingerichtet. Gesetzliche Aufbewahrungspflichten bleiben unberührt.

- Rechtsgrundlage: Art. 6 Abs. 1 lit. b DSGVO.
- Speicherdauer: bis zur Löschung des Kontos wie vorstehend beschrieben. Gesetzliche Aufbewahrungspflichten (z. B. § 147 AO, § 257 HGB) und Pflichten aus dem Digital Services Act (Abschnitt 13) bleiben unberührt.

## 11. Anmeldung mit Google (Social Login)

> Entwurf – noch nicht rechtlich geprüft

Sie können sich zusätzlich mit Ihrem Google-Konto anmelden und ein Nutzerkonto anlegen. Die Anmeldung mit Google ist freiwillig. Die Anmeldung mit E-Mail und Passwort beschreiben wir in Abschnitt 10.

**Anbieter:** Google Ireland Limited, Gordon House, Barrow Street, Dublin 4, Irland. Datenschutzerklärung: https://policies.google.com/privacy

**Übermittelte Daten:** E-Mail-Adresse, ein Name, sofern Google ihn übergibt, und eine technische Nutzerkennung. Ein Profilbild speichern wir nicht.

**Zweck:** Anmeldung und Nutzerkonto.

**Rechtsgrundlage:** Art. 6 Abs. 1 lit. b DSGVO.

Wenn Sie „Mit Google anmelden“ wählen, leiten wir Sie zur Anmeldeseite von Google weiter. Google verarbeitet Ihre Daten dort in eigener Verantwortung. Wir erhalten kein Passwort Ihres Google-Kontos. Die Sitzung danach liegt im localStorage und nicht in einem Cookie (Abschnitt 6b).

Eine Anmeldung mit Apple bieten wir derzeit nicht an.

## 12. Partner- und Händlerangebote

<!-- [Später] -->

Partner- und Händlerangebote gibt es derzeit noch nicht. Dieser Abschnitt gilt ab ihrer Einführung.

Neben den Inseraten unserer Nutzer zeigen wir künftig Angebote von Partner-Shops (Affiliate-Programme) und von Händlern, die uns ihre Angebote als Datenfeed bereitstellen. Diese Angebote sind als **„Werbung“** bzw. **„Anzeige“** gekennzeichnet. Der Kauf findet ausschließlich auf der Website des jeweiligen Shops bzw. Händlers statt.

**Klickzählung über eine eigene Weiterleitung:** Wenn Sie ein solches Angebot anklicken, führt der Link zunächst über eine Weiterleitungsadresse auf unserem eigenen Server und von dort zum Shop. Dabei speichern wir künftig: Angebot, Partner bzw. Händler, Zeitpunkt, Seite, von der Sie kamen. Ihre IP-Adresse speichern wir dabei **nicht**. Wir setzen dabei **keine Cookies** und lesen keine Informationen von Ihrem Endgerät aus. An den Shop übergeben wir lediglich eine nicht personenbezogene Klick- bzw. Kampagnenkennung, damit eine etwaige Provision uns zugeordnet werden kann.

- Zweck: Abrechnung von Provisionen, Erkennung von Klickbetrug, Statistik über die Nutzung der Angebote.
- Rechtsgrundlage: Art. 6 Abs. 1 lit. f DSGVO (berechtigtes Interesse an der Finanzierung der Plattform und an korrekter Abrechnung). § 25 TDDDG ist nicht betroffen, weil nichts auf Ihrem Endgerät gespeichert oder ausgelesen wird. <!-- *(⚖️ PRÜFEN)* -->
- Speicherdauer: 13 Monate; danach nur noch zusammengefasste Zahlen ohne Personenbezug.

**Nach der Weiterleitung:** Auf der Website des Shops bzw. Händlers und ggf. des Affiliate-Netzwerks gelten deren Datenschutzbestimmungen. Diese Anbieter können dort eigene Cookies setzen, um Ihren Kauf unserer Weiterleitung zuzuordnen; dafür sind sie selbst verantwortlich. Partner: <!-- [LISTE DER AFFILIATE-NETZWERKE / PARTNER-SHOPS mit Anschrift] -->

**Keine Partner-Pixel ohne Einwilligung:** Tracking-Pixel oder Skripte von Partnern oder Netzwerken binden wir auf Emporobot **nicht** ein. Sollten wir dies künftig tun wollen, geschieht das nur nach Ihrer vorherigen Einwilligung (Art. 6 Abs. 1 lit. a DSGVO, § 25 Abs. 1 TDDDG), die Sie jederzeit widerrufen können.

**Händler-Feeds:** Von Händlern, die künftig Angebote per Feed liefern, verarbeiten wir die Firmen- und Kontaktdaten der Ansprechpartner sowie die Angebotsdaten zur Vertragsdurchführung (Art. 6 Abs. 1 lit. b DSGVO) und zur Erfüllung von Pflichten aus dem Digital Services Act (Art. 6 Abs. 1 lit. c DSGVO, Abschnitt 13).

## 13. Pflichten nach dem Digital Services Act und Verifizierung gewerblicher Verkäufer

**Nachverfolgbarkeit gewerblicher Verkäufer (Art. 30 DSA):** Im Profil erfassen wir den Kontotyp (privat oder Händler), den Anzeigenamen, das Land und die Sprache. Bei Händlern können Sie freiwillig einen Firmennamen und eine USt-IdNr. eintragen. Bei einem veröffentlichten Inserat können Anzeigename, Kontotyp, Land und, bei Händlern, Firmenname und USt-IdNr. öffentlich erscheinen. E-Mail, Telefon, Straße und Rolle veröffentlichen wir darüber nicht. Weitergehende Nachweise, etwa einen Identitäts- oder Gewerbenachweis nach Art. 30 DSA, fragt das Profilformular nicht ab. Solche Nachweise können wir auf Anforderung oder im Rahmen der Prüfung eines Inserats erheben. Eine Ausweiskopie, Zahlungskontodaten oder eine Registerbescheinigung speichert das Profil nicht. Soweit wir Angaben nach Art. 30 DSA tatsächlich erhalten, ist Rechtsgrundlage Art. 6 Abs. 1 lit. c DSGVO, soweit die Vorschrift für uns gilt, sonst Art. 6 Abs. 1 lit. f DSGVO. Emporobot ist ein Kleinstunternehmen; Art. 30 bis 32 DSA gelten nach Art. 29 DSA nicht zwingend. Die Prüfung eines Inserats ist keine Prüfung der Ware. <!-- *(⚖️ PRÜFEN: Umfang einer späteren Ausweisprüfung, Schwärzung, ob ein externer Identifizierungsdienst eingesetzt wird. Art. 30 Abs. 5 DSA nennt für erhobene Angaben die Vertragsdauer und sechs Monate danach; eine solche Frist ist im System nicht hinterlegt.)* -->

**Meldungen und Moderation (Art. 16–18 DSA):** Eine Meldung zu einem veröffentlichten Inserat ist nur mit Anmeldung möglich. Wir speichern die Kennung des Inserats, die Meldekategorie, die Begründung, Ihren Namen, Ihre E-Mail-Adresse, Ihre Bestätigung, dass die Angaben nach bestem Wissen zutreffen, und die Kennung Ihres Kontos. Die Funktion heißt `submit_content_report`. Sie erhalten eine Vorgangsnummer. Wir informieren die betroffene Person über unsere Entscheidung und deren Gründe (Art. 17 DSA), nennen dabei aber nicht Ihren Namen, außer bei gemeldeten Verletzungen von geistigem Eigentum, wenn dies erforderlich ist. Bei der Löschung Ihres Kontos ersetzen wir in Meldungen, deren E-Mail-Adresse der E-Mail-Adresse des Kontos entspricht, den Namen durch „Anonym“ und die E-Mail-Adresse durch eine nicht zustellbare Ersatzadresse. Die Meldung selbst löschen wir dabei nicht. Wird das betroffene Inserat gelöscht, bleibt die Meldung gespeichert und der Bezug zum Inserat entfällt. Eine automatische Löschfrist für Meldungen ist nicht eingerichtet. Bei Verdacht auf Straftaten, die eine Gefahr für Leben oder Sicherheit von Personen darstellen, sind wir verpflichtet, Strafverfolgungsbehörden zu informieren (Art. 18 DSA). Rechtsgrundlage: Art. 6 Abs. 1 lit. c DSGVO, ergänzend lit. f.

**Behördenanfragen:** Auf Anordnung von Behörden oder Gerichten geben wir Daten heraus, soweit wir dazu gesetzlich verpflichtet sind (Art. 6 Abs. 1 lit. c DSGVO, Art. 9 und 10 DSA).

<!-- **Steuerliche Meldepflichten:** [⚖️ PRÜFEN: Ob Emporobot als Plattformbetreiber im Sinne des Plattformen-Steuertransparenzgesetzes (PStTG, DAC7) Verkäuferdaten an das Bundeszentralamt für Steuern melden muss – spätestens in der Zahlungsphase mit Provision wahrscheinlich. Falls ja: Abschnitt mit Datenkategorien, Rechtsgrundlage Art. 6 Abs. 1 lit. c DSGVO i. V. m. PStTG und Aufbewahrung 10 Jahre ergänzen.] -->

## 14. Inserate, Nachrichten und Vermittlung

**Inserate:** Inhalte Ihrer Inserate (Titel, Beschreibung, Fotos, Zustandsstufe und Selbstauskunft wie Betriebsstunden, Baujahr, Mängel, Preis und Währung, Standortland und Ort, Versandoption) sowie Ihr Anzeigename und – bei Händlern – Firmenname und USt-IdNr., wenn Sie sie eingetragen haben, sind bei einem veröffentlichten Inserat **öffentlich weltweit sichtbar**. Eine Straße zeigen wir nicht an. Eine Postleitzahl kann am Inserat gespeichert sein; der öffentliche Katalog zeigt sie nicht.

**Fotos ohne Standortdaten:** Fotos bereiten wir **in Ihrem Browser** auf, bevor sie zu Supabase Storage hochgeladen werden. Dabei entfernen wir Metadaten (EXIF), insbesondere Standortdaten, und richten die sichtbaren Pixel nach der Aufnahmeausrichtung aus. Eine Drehung um 90 Grad erfolgt ebenfalls in Ihrem Browser. Auf unserem Server bereiten wir die Fotos nicht auf. Erst die so erzeugte Datei wird in Supabase Storage (Frankfurt) abgelegt. Wir empfehlen trotzdem, keine Personen, Kennzeichen oder Adressen abzubilden.

**Kaufanfragen und Postfach:** Eine Kaufanfrage ist nur mit Anmeldung und nur zu einem veröffentlichten Inserat einer anderen Person möglich. Wir speichern die Kennung des Inserats, die Kennung Ihres Kontos, den Kontaktnamen, die Kontakt-E-Mail, die Nachricht und Ihre Bestätigung, dass Emporobot nur vermittelt. Ein Lieferland und einen eigenen Preisvorschlag fragt das Formular nicht ab. Zweck ist die Vermittlung des Kontakts zwischen Käufer und Verkäufer. Käufer und Verkäufer sehen die Anfrage in ihrem Postfach, einschließlich Kontaktname, Kontakt-E-Mail, Nachricht, Status und Inserat. Der Verkäufer kann den Status auf offen, beantwortet oder geschlossen setzen. Die E-Mail-Adresse des Verkäufers steht nicht in der Kaufanfrage. Einen Chat gibt es nicht. Dasselbe Konto kann zum selben Inserat höchstens alle 10 Minuten eine Kaufanfrage speichern und höchstens 10 Kaufanfragen in einer Stunde.

Die Funktion `notify-purchase-request` benachrichtigt den Verkäufer per E-Mail, sofern der Versand eingerichtet ist. Die E-Mail nennt den Titel des Inserats, den Kontaktnamen und die Nachricht und verweist auf das Postfach. Absender ist support@emporobot.com. Der Versand läuft verschlüsselt über SMTP auf Port 465 bei IONOS SE. Schlägt der Versand fehl oder ist er nicht eingerichtet, bleibt die Kaufanfrage gespeichert. Es entsteht keine Zahlungsabwicklung.

**Keine Zahlung:** Wir speichern keine Zahlungsdaten und bieten keinen Treuhandservice. Vertrag, Zahlung und Übergabe bleiben zwischen Käufer und Verkäufer.

**Wechselkurse:** Der Marktplatz rechnet Preise nicht über einen Abruf bei der Europäischen Zentralbank um. Feste Beispielkurse gehören zum gekennzeichneten Beispielkatalog. Dabei übermitteln wir keine personenbezogenen Daten an eine Kursquelle.

- Rechtsgrundlage: Art. 6 Abs. 1 lit. b DSGVO; für die Missbrauchsbegrenzung Art. 6 Abs. 1 lit. f DSGVO.
- Speicherdauer: Inserate und Fotos, bis Sie das Inserat oder das Konto löschen. Kaufanfragen, bis die Kontolöschung sie entfernt (Abschnitt 10). Eine automatische Löschung nach einer festen Zahl von Monaten ist nicht eingerichtet.

## 15. Partner-Inspektion

<!-- [Später, optional] -->

Eine Partner-Inspektion ist derzeit **nicht verfügbar**. Ob und wann sie eingeführt wird, steht noch nicht fest. Bis dahin übermitteln wir keine Daten an Prüfer. Die folgende Beschreibung gilt erst ab der Einführung:

Sofern wir künftig eine Inspektion durch einen Partner-Prüfer anbieten, übermitteln wir die nötigen Angaben (Name, Kontaktdaten, Inserat, Standort des Geräts) an den von Ihnen gewählten Prüfer. Derzeit gibt es keinen Partner-Prüfer. Der Prüfer wäre für seine Verarbeitung selbst verantwortlich. Der Prüfbericht würde mit Ihrem Inserat veröffentlicht, wenn Sie das wünschen. Rechtsgrundlage wäre dann Art. 6 Abs. 1 lit. b DSGVO.

## 16. Zahlungen über einen Zahlungsdienstleister

<!-- [Später, Platzhalter] -->

Emporobot wickelt derzeit **keine Zahlungen** ab; Käufer und Verkäufer vereinbaren die Zahlung direkt miteinander (Abschnitt 14). Ob und wann eine Zahlungsfunktion eingeführt wird, steht noch nicht fest. Die folgende Beschreibung gilt erst ab der Einführung:

Sofern wir künftig Zahlungen über Emporobot abwickeln, geschieht das über einen Zahlungsdienstleister, der noch nicht gewählt ist. Derzeit laufen Zahlungen nicht über Emporobot; Käufer und Verkäufer wickeln sie direkt ab. Rechtsgrundlage wäre dann Art. 6 Abs. 1 lit. b und c DSGVO. Aufbewahrung von Buchungsbelegen: bis zu 8 bzw. 10 Jahre (§ 147 AO, § 257 HGB). <!-- *(⚖️ PRÜFEN: Rollenverteilung, sobald ein Zahlungsdienstleister gewählt ist.)* -->

## 17. Empfänger und Drittlandübermittlung

Empfänger Ihrer Daten sind nur die genannten Dienstleister (Auftragsverarbeiter), andere Nutzer im beschriebenen Umfang sowie Behörden, soweit gesetzlich vorgeschrieben. Wir verkaufen keine personenbezogenen Daten.

Eine Übermittlung in Länder außerhalb des EWR erfolgt nur, wenn ein Angemessenheitsbeschluss (z. B. EU-U.S. Data Privacy Framework für zertifizierte Unternehmen) oder geeignete Garantien (EU-Standardvertragsklauseln, Art. 46 DSGVO) vorliegen. Das betrifft insbesondere GitHub (USA<!--, Phase A -->). Für Supabase Inc. ist ein Drittlandbezug noch zu prüfen (Abschnitt 4.2). Bei der Anmeldung mit Google kann der Anbieter Daten verarbeiten (Abschnitt 11). Reichweitenanalyse, Fehler-Log, das Protokoll administrativer Aktionen, Konten, Inserate, Kaufanfragen, Meldungen und die Warteliste verarbeiten wir bei Supabase in Frankfurt (Abschnitte 4.2, 6c, 7, 8a, 8b, 10, 13 und 14). Wartelisten-E-Mails, Konto-Mails und die Benachrichtigung bei einer Kaufanfrage versendet IONOS SE in Deutschland (Abschnitte 7, 10 und 14).

Da Emporobot ein weltweiter Marktplatz ist, sind öffentliche Inserate weltweit abrufbar, und Nachrichten können an Nutzer in Drittländern gehen; dies geschieht auf Ihre Veranlassung zur Vertragserfüllung (Art. 49 Abs. 1 lit. b DSGVO). <!-- *(⚖️ PRÜFEN.)* -->

## 18. Speicherdauer im Überblick

| Daten | Speicherdauer |
| --- | --- |
| Warteliste, unbestätigt, einschließlich Altdaten ohne Einwilligung | 7 Tage, danach Löschung. Altdaten ohne Einwilligung werden nicht angeschrieben |
| Warteliste, bestätigt (E-Mail-Adresse, Sprache, Einwilligung) | bis zum Widerruf, zur Abmeldung oder bis der Zweck entfällt |
| Reichweitenanalyse, Rohereignisse | höchstens 48 Stunden |
| Reichweitenanalyse, Tagessummen und Funnels | 24 Monate. Suchbegriffe in den Tagessummen erst ab zwei Treffern am selben Tag |
| Technisches Fehler-Log | 30 Tage nach dem letzten Auftreten |
| Protokoll administrativer Aktionen | 3 Jahre |
| Sitzung im localStorage (Sitzungs-Token, Anmeldezeitpunkt) | höchstens 7 Tage, Beendigung im Browser; Löschung beim Abmelden |
| Begrenzung von Anfragen nach IP-Adresse | derzeit nicht im Einsatz; sofern wir sie künftig einsetzen, nur für die Dauer der Prüfung |
| Server-Logs der Web-Anwendung | 14 Tage |
| GitHub-Pages-Protokolle | durch GitHub festgelegt |
| Suchbegriff und Filter in der Adresse | nicht als eigene Datei. Der Suchbegriff kann bei eingeschalteter Messung zusätzlich in der Reichweitenanalyse stehen (Abschnitt 6c) |
| Darstellung (`emporobot-theme`) | in Ihrem Browser, bis Sie sie ändern oder löschen |
| Datensicherungen bei Supabase | Supabase erstellt sie nach eigenen Angaben |
| Nutzerkonto nach Löschung | mit der Funktion `delete-account`: Auth-Konto, Profil, Inserate, Fotos und Kaufanfragen. Keine zusätzliche Karenzfrist. Meldungen bleiben mit ersetztem Namen und ersetzter E-Mail. Gesetzliche Pflichten bleiben unberührt |
| Profilangaben gewerblicher Verkäufer | bis zur Kontolöschung. Das Formular speichert Kontotyp, Land, freiwilligen Firmennamen und freiwillige USt-IdNr. Weitergehende Nachweise nach Art. 30 DSA speichert es nicht |
| Inserate und Fotos | bis Sie das Inserat oder das Konto löschen. Eine automatische Monatsfrist ist nicht eingerichtet |
| Kaufanfragen | bis die Kontolöschung sie entfernt. Eine automatische Monatsfrist ist nicht eingerichtet |
| Klickdaten künftiger Partner-/Händlerangebote | 13 Monate, danach nur zusammengefasste Zahlen |
| Buchungsbelege (erst Zahlungs-/Provisionsphase) | 6 Jahre (§ 257 HGB) bzw. 8/10 Jahre (§ 147 AO) |

Danach löschen wir die Daten oder schränken ihre Verarbeitung ein, wenn gesetzliche Aufbewahrungspflichten entgegenstehen.

## 19. Ihre Rechte

Sie haben das Recht auf
- Auskunft (Art. 15 DSGVO),
- Berichtigung (Art. 16 DSGVO),
- Löschung (Art. 17 DSGVO),
- Einschränkung der Verarbeitung (Art. 18 DSGVO),
- Datenübertragbarkeit (Art. 20 DSGVO),
- Widerruf erteilter Einwilligungen mit Wirkung für die Zukunft (Art. 7 Abs. 3 DSGVO).

**Widerspruchsrecht (Art. 21 DSGVO):** Soweit wir Daten auf Grundlage berechtigter Interessen (Art. 6 Abs. 1 lit. f DSGVO) verarbeiten, können Sie aus Gründen, die sich aus Ihrer besonderen Situation ergeben, jederzeit widersprechen. Wir verarbeiten die Daten dann nicht mehr, es sei denn, wir können zwingende schutzwürdige Gründe nachweisen oder die Verarbeitung dient der Geltendmachung, Ausübung oder Verteidigung von Rechtsansprüchen.

Wenden Sie sich dazu an support@emporobot.com.

**Beschwerderecht (Art. 77 DSGVO):** Sie können sich bei einer Datenschutz-Aufsichtsbehörde beschweren, insbesondere in dem Mitgliedstaat Ihres Aufenthalts, Arbeitsplatzes oder des mutmaßlichen Verstoßes. Für uns zuständig ist:
Landesbeauftragte für Datenschutz und Informationsfreiheit Nordrhein-Westfalen (LDI NRW), Kavalleriestraße 2–4, 40213 Düsseldorf, https://www.ldi.nrw.de

## 20. Pflicht zur Bereitstellung, Mindestalter

Die Bereitstellung der Daten ist für die Nutzung von Konto und Marktplatz erforderlich; ohne sie können Sie diese Funktionen nicht nutzen. Die Eintragung in die Warteliste ist freiwillig. Die Anmeldung mit Google ist eine zusätzliche freiwillige Möglichkeit neben E-Mail und Passwort. Die Nutzung des Marktplatzes ist nur ab 18 Jahren gestattet.

## 21. Keine automatisierte Entscheidungsfindung

Wir treffen keine ausschließlich automatisierten Entscheidungen einschließlich Profiling im Sinne von Art. 22 DSGVO, die Ihnen gegenüber rechtliche Wirkung entfalten oder Sie in ähnlicher Weise erheblich beeinträchtigen. Die Reihenfolge von Suchergebnissen (Ranking) erläutern wir in den Nutzungsbedingungen, Abschnitt 14.

## 22. Datensicherheit

Wir verwenden TLS-Verschlüsselung (HTTPS), schützen die Datenbank durch Zugriffsregeln auf Zeilenebene, trennen Test- und Produktionsdaten und entfernen Metadaten aus Fotos im Browser, bevor sie hochgeladen werden (Abschnitt 14). Wartelisten-E-Mails, Konto-Mails und die Benachrichtigung bei einer Kaufanfrage übertragen wir verschlüsselt (Abschnitte 7, 10 und 14). Passwörter speichert Supabase Auth nur als Hash. Supabase erstellt nach eigenen Angaben Datensicherungen (Art. 32 DSGVO).

## 23. Nutzer außerhalb der EU

Emporobot ist weltweit erreichbar. Wir wenden die in dieser Erklärung beschriebenen Grundsätze und Rechte nach der DSGVO **auf alle Nutzerinnen und Nutzer gleichermaßen an**, unabhängig von ihrem Wohnort. Ihre Daten werden in der EU (Frankfurt am Main) gespeichert; zu Übermittlungen siehe Abschnitt 17.

- **Schweiz:** Es gilt zusätzlich das Schweizer Datenschutzgesetz (DSG). Sie können sich auch beim Eidgenössischen Datenschutz- und Öffentlichkeitsbeauftragten (EDÖB), https://www.edoeb.admin.ch, beschweren.
- **Vereinigtes Königreich:** Es gilt zusätzlich die UK GDPR. Sie können sich auch beim Information Commissioner's Office (ICO), https://ico.org.uk, beschweren.
- **Andere Länder (z. B. US-Bundesstaaten wie Kalifornien):** Wir verkaufen keine personenbezogenen Daten und geben sie nicht für kontextübergreifende Werbung weiter. Ihre Rechte auf Auskunft, Berichtigung und Löschung können Sie über support@emporobot.com geltend machen.

<!-- *(⚖️ PRÜFEN: Ob ein Vertreter nach Art. 27 UK GDPR bzw. Art. 14 DSG nötig ist, sobald gezielt Nutzer in UK oder der Schweiz angesprochen werden; ob für einzelne Zielmärkte weitere Pflichtangaben (z. B. CCPA/CPRA, LGPD) gelten.)* -->

## 24. Änderungen

Wir passen diese Datenschutzerklärung an, wenn sich unser Angebot oder die Rechtslage ändert, insbesondere bei der Reichweitenanalyse, der Warteliste, bei Konten und Kaufanfragen und bei der künftigen Einführung von Partner- und Händlerangeboten oder einer Zahlungsfunktion. Es gilt die jeweils hier veröffentlichte Fassung.
