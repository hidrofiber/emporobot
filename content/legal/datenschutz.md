# Datenschutzerklärung

<!--
> **Entwurf v3 (prüfungsreif), Stand 30.11.2026. Nicht ohne anwaltliche Prüfung als endgültig veröffentlichen.** Keine Rechtsberatung. Grundlage: Hidros Entscheidungen vom 29.11.2026, Felix' `technik-vorschlag-datenschutz.md` und `supabase-pruefung.md`, QA zu PR #7 und der Live-Stand nach PR #10 (Commit f8e1557, 30.11.2026). Abschnitte sind markiert: **[Phase A]** = Vorschau auf GitHub Pages, **[Phase B]** = Marktplatz mit Supabase (Frankfurt), **[Später]** = geplante Funktionen. Vor jeder Veröffentlichung nur die tatsächlich aktiven Verarbeitungen stehen lassen. Platzhalter `[…]` siehe `liste-platzhalter.md`. **⚖️ PRÜFEN** = anwaltlich prüfen lassen.
-->

Stand: [DATUM DER VERÖFFENTLICHUNG]

## 1. Verantwortlicher

Verantwortlich im Sinne der Datenschutz-Grundverordnung (DSGVO) ist:

Hidro Youssef<!-- [OPTIONAL: „Emporobot“] --><br>
Einzelunternehmer<br>
[STRASSE UND HAUSNUMMER]<br>
[PLZ] Bonn<br>
Deutschland<br>
E-Mail: [DATENSCHUTZ-E-MAIL]<br>
Telefon: [TELEFONNUMMER]

**Datenschutzbeauftragter:** Ein Datenschutzbeauftragter ist derzeit nicht benannt, da die Voraussetzungen des Art. 37 DSGVO und des § 38 BDSG (in der Regel mindestens 20 Personen, die ständig mit der automatisierten Verarbeitung personenbezogener Daten beschäftigt sind) nicht vorliegen. <!-- *(⚖️ PRÜFEN: Mit wachsendem Marktplatz, insbesondere bei umfangreicher Verifizierung gewerblicher Verkäufer, erneut bewerten.)* -->

## 2. Überblick

Emporobot ist ein weltweiter Online-Marktplatz für neue und gebrauchte Roboter. Wir verarbeiten personenbezogene Daten nur, soweit dies für die Bereitstellung der Website und des Marktplatzes, zur Erfüllung gesetzlicher Pflichten oder mit Ihrer Einwilligung erforderlich ist.

- Wir setzen **keine** Analyse-, Tracking- oder Werbe-Cookies ein.
- Wir binden **keine** Schriftarten oder Skripte von Drittanbietern wie Google Fonts oder Google reCAPTCHA ein.
- Sofern künftig Partnerangebote angezeigt werden, können auch Klicks darauf über eine eigene Weiterleitung, ohne Cookies und ohne Partner-Pixel, verarbeitet werden; derzeit werden keine Partnerangebote angezeigt (siehe Abschnitt 12).
- Unsere Datenbank, die Anmeldung und die Bildspeicherung liegen in einem Rechenzentrum in **Frankfurt am Main**<!-- (Phase B) -->.

## 3. Rechtsgrundlagen

- **Art. 6 Abs. 1 lit. a DSGVO** – Einwilligung (z. B. Warteliste) <!-- künftig etwaige Partner-Pixel -->
- **Art. 6 Abs. 1 lit. b DSGVO** – Vertrag bzw. vorvertragliche Maßnahmen (z. B. Nutzerkonto, Social Login, Marktplatz-Funktionen)
- **Art. 6 Abs. 1 lit. c DSGVO** – rechtliche Verpflichtung (z. B. Digital Services Act, Steuer- und Handelsrecht)
- **Art. 6 Abs. 1 lit. f DSGVO** – berechtigte Interessen (z. B. sicherer Betrieb, Spam- und Missbrauchsabwehr) <!-- Abrechnung von Partnerprovisionen -->
- **§ 25 Abs. 1 TDDDG** – Einwilligung für nicht erforderliche Zugriffe auf Ihr Endgerät
- **§ 25 Abs. 2 Nr. 2 TDDDG** – Speichern von Informationen auf Ihrem Endgerät, soweit unbedingt erforderlich

## 4. Hosting und Infrastruktur

### 4.1 Vorschau über GitHub Pages

Die Vorschau-Website wird über GitHub Pages bereitgestellt. Anbieter: GitHub, Inc., 88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, USA.

Beim Aufruf einer GitHub-Pages-Seite **protokolliert und speichert GitHub die IP-Adresse der Besucherinnen und Besucher zu Sicherheitszwecken**, unabhängig davon, ob Sie bei GitHub angemeldet sind. Zusätzlich verarbeitet GitHub technisch notwendige Verbindungsdaten (Datum und Uhrzeit, aufgerufene Seite, Browser-Informationen), um die Seite auszuliefern. Wie lange GitHub diese Protokolle aufbewahrt, ist in der GitHub-Dokumentation nicht angegeben; die Speicherdauer liegt bei GitHub. Wir selbst erhalten diese Protokolle nicht.

- Rechtsgrundlage: Art. 6 Abs. 1 lit. f DSGVO (berechtigtes Interesse an einer zuverlässigen, kostenlosen Bereitstellung der Vorschau).
- Drittlandübermittlung: GitHub kann diese Daten in den USA verarbeiten. GitHub, Inc. ist (über Microsoft) nach dem EU-U.S. Data Privacy Framework zertifiziert (Angemessenheitsbeschluss der EU-Kommission vom 10.07.2023, Art. 45 DSGVO). <!-- *(⚖️ PRÜFEN: Zertifizierungsstatus vor Veröffentlichung auf dataprivacyframework.gov bestätigen.)* -->
- Cookies: GitHub setzt beim Abruf der Vorschau keine Cookies (geprüft am 30.11.2026 ohne GitHub-Anmeldung). Die Vorschau lädt keine Inhalte von Drittanbietern. Unsere Vorschau selbst setzt keine Cookies; zum lokalen Speicher für die Darstellung siehe Abschnitt 6.
- Datenschutzhinweise von GitHub: https://docs.github.com/de/site-policy/privacy-policies/github-general-privacy-statement
<!-- *(⚖️ PRÜFEN: Ob für ein kostenloses, öffentliches Repository ein Auftragsverarbeitungsvertrag mit GitHub zu Pages-Besucherdaten besteht oder GitHub hier als eigener Verantwortlicher darzustellen ist.)* -->

Die Vorschau enthält keine Nutzerkonten und keine Datenbank. Die Angebote sind Beispieldaten. Das Wartelisten-Formular, das Anfrageformular und der Inserat-Assistent der Vorschau speichern und versenden nichts; Ihre Eingaben bleiben in Ihrem Browser und gehen beim Verlassen der Seite verloren.

### 4.2 Datenbank, Anmeldung und Dateispeicher: Supabase (Frankfurt)

Für unsere Datenbank (PostgreSQL), die Anmeldung (Supabase Auth) und den Dateispeicher (Supabase Storage) nutzen wir Supabase. Vertragspartner und Auftragsverarbeiter ist die **Supabase Pte. Ltd.**, 65 Chulia Street #38-02/03, OCBC Centre, Singapur 049513 (Datenschutz-Kontakt: privacy@supabase.io).

- **Speicherort:** Unser Projekt liegt in der Region **Frankfurt am Main, Deutschland** (Amazon Web Services, `eu-central-1`). Dort liegen die Datenbank, die Anmeldedaten, die gespeicherten Dateien und die Datensicherungen; Datensicherungen werden nach höchstens 7 Tagen überschrieben.
- **Auftragsverarbeitung:** Der Vertrag zur Auftragsverarbeitung nach Art. 28 DSGVO (Data Processing Addendum) ist Bestandteil der Nutzungsbedingungen von Supabase.
- **Zugriffe außerhalb der EU:** Supabase sichert keine ausnahmslose Bindung an die Region zu. Insbesondere können der Support (u. a. durch Supabase, Inc., USA, anlassbezogen) und Unterauftragsverarbeiter wie Amazon Web Services, Inc. und Cloudflare, Inc. (USA) Daten verarbeiten. Bei der Auslieferung gespeicherter Dateien (z. B. Inseratsbilder) kann ein weltweites Content Delivery Network von Cloudflare Kopien zwischenspeichern.
- **Rechtsgrundlage der Übermittlung:** Für Singapur und die USA hat Supabase mit uns die **EU-Standardvertragsklauseln** (Durchführungsbeschluss (EU) 2021/914, Art. 46 Abs. 2 lit. c DSGVO) vereinbart; sie gelten mit Annahme der Supabase-Bedingungen als unterzeichnet. Für Singapur besteht kein Angemessenheitsbeschluss der EU-Kommission. Eine Zertifizierung von Supabase nach dem EU-U.S. Data Privacy Framework ist uns nicht bekannt. <!-- *(⚖️ PRÜFEN: DPF-Status von Supabase unbestätigt; Transfer Impact Assessment von Supabase prüfen und Ausreichen der SCCs für Singapur und USA bewerten.)* -->
- Liste der Unterauftragsverarbeiter: https://supabase.com/legal/customer-resources/subprocessor-list
- Datenschutzhinweise von Supabase: https://supabase.com/privacy

### 4.3 Server für die Web-Anwendung

<!-- [Phase B, Platzhalter] -->
<!-- [NOCH OFFEN – erst einsetzen, wenn der Host für die Server-Teile der Web-Anwendung feststeht.] -->

Die Web-Anwendung (Seitenauslieferung, Anmelde-Rückleitung, Bild-Upload, Weiterleitungen zu künftigen Partnerangeboten) läuft bei [APP-HOST mit Anschrift und Serverstandort, z. B. IONOS SE, Elgendorfer Str. 57, 56410 Montabaur, Server in Deutschland]. Auftragsverarbeitung nach Art. 28 DSGVO. Dabei werden Server-Logdateien erstellt: IP-Adresse, Datum und Uhrzeit, angeforderte URL, HTTP-Statuscode, übertragene Datenmenge, Referrer, Browser und Betriebssystem.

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

Wir speichern nur Informationen auf Ihrem Endgerät oder lesen sie aus, wenn dies für einen von Ihnen ausdrücklich gewünschten Dienst unbedingt erforderlich ist (§ 25 Abs. 2 Nr. 2 TDDDG). Dafür ist keine Einwilligung erforderlich. Analyse-, Marketing- oder Tracking-Cookies verwenden wir nicht; deshalb zeigen wir kein Einwilligungsbanner.

**Lokaler Speicher (Vorschau und Marktplatz):**

| Name | Art | Zweck | Speicherdauer |
| --- | --- | --- | --- |
| `emporobot-theme` | Lokaler Speicher Ihres Browsers (localStorage), kein Cookie | Merkt sich die von Ihnen gewählte Darstellung (hell, dunkel oder wie im System). Wird **nur angelegt, wenn Sie die Darstellung aktiv umstellen**. Enthält nur den Wert „light“, „dark“ bzw. „system“, keine Kennung. Der Wert wird nicht an uns oder Dritte übertragen. | Bis Sie die Einstellung ändern oder die Website-Daten in Ihrem Browser löschen |

Die Sprache steht in der Adresse (`/de`, `/en`); dafür setzen wir kein Cookie. <!-- *(⚖️ PRÜFEN: Einordnung des Theme-Speichers als „unbedingt erforderlich“ für den vom Nutzer gewünschten Dienst nach § 25 Abs. 2 Nr. 2 TDDDG.)* -->

**Zusätzlich beim Marktplatz mit Nutzerkonto:** <!-- [Phase B] -->

| Name | Zweck | Speicherdauer |
| --- | --- | --- |
| `sb-[PROJEKT-REF]-auth-token` (bei großen Werten aufgeteilt in `.0`, `.1` …) | Hält Sie nach der Anmeldung angemeldet (Zugangs- und Erneuerungs-Token von Supabase Auth) | **7 Tage**, danach erneute Anmeldung nötig; Löschung beim Abmelden |
| `sb-[PROJEKT-REF]-auth-token-code-verifier` (und Varianten mit `-flow-…`) | Sicherheitswert für die Anmeldung über Google oder Apple bzw. per E-Mail-Link (PKCE-Verfahren) | Nur während des Anmeldevorgangs, danach gelöscht; höchstens 7 Tage |

Sprache und Anzeigewährung speichern wir in Ihrem Nutzerprofil bzw. in der Adresse, nicht in Cookies. Sollten wir künftig einwilligungspflichtige Dienste einsetzen (z. B. Partner-Pixel, Abschnitt 12), holen wir vorher Ihre Einwilligung ein und passen diese Erklärung an. <!-- *(⚖️ PRÜFEN: Tatsächliche Cookie-Liste vor Go-live gegen die gebaute App abgleichen.)* -->

## 6a. Suche und Filter

Suchbegriffe und Filter (z. B. Kategorie, Zustand, Hersteller, Preis, Traglast, Versand, Sortierung, Seite) werden **in der Adresse der Suchseite** gespeichert (z. B. `/de/suche?q=greifer&zustand=gut`). Die Suche läuft vollständig in Ihrem Browser über die mit der Seite ausgelieferten Beispielangebote. Wir speichern Ihre Suchanfragen nicht, werten sie nicht aus und setzen dafür weder Cookies noch lokalen Speicher ein. Beim Wechsel der Sprache bleiben Suchbegriff und Filter in der Adresse erhalten.

Wenn Sie eine Suchadresse direkt aufrufen, neu laden, als Lesezeichen speichern oder teilen, ist sie Teil der Anfrage an den Server und kann dort in den Protokollen erscheinen (in der Vorschau bei GitHub, Abschnitt 4.1; später beim App-Host, Abschnitt 4.3). Geben Sie deshalb bitte keine personenbezogenen Daten in das Suchfeld ein. Rechtsgrundlage: Art. 6 Abs. 1 lit. f DSGVO (nutzerfreundliche, teilbare Suche).

## 7. Warteliste

Sie können sich in die Warteliste eintragen, um über den Start von Emporobot informiert zu werden. **Die Warteliste speichert Daten erst, sobald unsere Supabase-Datenbank in Betrieb ist.** Bis dahin wird nichts gespeichert oder versendet. Wir nutzen dafür keinen externen Newsletter-Dienst.

**Verarbeitete Daten:** E-Mail-Adresse (Pflicht); Ihre Rolle (Käufer, Verkäufer oder beides; freiwillig); Sprache; Zeitpunkt der Eintragung und der Bestätigung; IP-Adresse zum Nachweis der Einwilligung.

**Zweck:** Benachrichtigung über den Start und wenige Informationen zu Emporobot, abgestimmt auf Ihre Rolle.

**Rechtsgrundlage:** Ihre Einwilligung, Art. 6 Abs. 1 lit. a DSGVO, § 7 Abs. 2 Nr. 2 UWG; Einwilligungsnachweis: Art. 6 Abs. 1 lit. c i. V. m. Art. 7 Abs. 1 DSGVO.

**Double-Opt-in:** Nach der Eintragung erhalten Sie eine E-Mail mit einem Bestätigungslink. Erst nach Bestätigung nehmen wir Ihre Adresse aktiv in die Warteliste auf. Unbestätigte Einträge löschen wir nach **30 Tagen**.

**Versand:** Die Bestätigungs-E-Mail versenden wir über unseren eigenen SMTP-Versanddienst [SMTP-ANBIETER], der im Auftrag von uns tätig ist (Art. 28 DSGVO). <!-- mit Anschrift und Serverstandort --> <!-- *(⚖️ PRÜFEN: bei einem Anbieter außerhalb der EU Drittlandgrundlage ergänzen.)* -->

**Widerruf:** Sie können Ihre Einwilligung jederzeit mit Wirkung für die Zukunft widerrufen, z. B. über den Abmeldelink in jeder E-Mail oder per E-Mail an [DATENSCHUTZ-E-MAIL]. Die Rechtmäßigkeit der bis dahin erfolgten Verarbeitung bleibt unberührt.

**Speicherdauer:** Bis zum Widerruf oder bis **12 Monate** nach dem Start des Marktplatzes, sofern Sie kein Nutzerkonto anlegen. Den Einwilligungsnachweis (E-Mail, Zeitpunkte, IP-Adresse, Sprache, Rolle) bewahren wir **drei Jahre** nach Ende der Verarbeitung auf (Art. 5 Abs. 2, Art. 7 Abs. 1 DSGVO; regelmäßige Verjährungsfrist).

**Speicherort:** Supabase, Frankfurt (Abschnitt 4.2).

## 8. Schutz vor Spam und Missbrauch

Formulare (Warteliste, Registrierung, Kontakt, Meldungen) schützen wir wie folgt:

- **Honeypot:** ein für Menschen unsichtbares Feld, das automatisierte Programme ausfüllen. Solche Einträge verwerfen wir. Es werden dabei keine zusätzlichen Daten erhoben.
- **Ratenbegrenzung:** Unser Server zählt Anfragen pro IP-Adresse in einem kurzen Zeitfenster und blockiert zu viele Anfragen vorübergehend. Die IP-Adresse wird dafür nur flüchtig verarbeitet und spätestens nach 24 Stunden verworfen. Es werden keine Cookies gesetzt.
<!-- [OPTIONAL, nur falls aktiviert] Friendly Captcha: Bei erhöhtem Missbrauch setzen wir Friendly Captcha der Friendly Captcha GmbH, Am Anger 3–5, 82237 Wörthsee, Deutschland, ein. Ihr Browser löst dabei eine Rechenaufgabe; dazu werden IP-Adresse (zur Missbrauchserkennung) und technische Browserdaten an den Anbieter übertragen. Friendly Captcha setzt nach Angaben des Anbieters keine Cookies und kein Tracking ein. Wir nutzen den Server-Standort in der EU (Deutschland). Auftragsverarbeitung nach Art. 28 DSGVO. Datenschutzhinweise: https://friendlycaptcha.com/privacy/gdpr/ -->
- Google reCAPTCHA setzen wir **nicht** ein.

Rechtsgrundlage: Art. 6 Abs. 1 lit. f DSGVO (berechtigtes Interesse an der Abwehr von Spam, Missbrauch und Angriffen).

## 9. Kontaktaufnahme

Wenn Sie uns per E-Mail oder Kontaktformular kontaktieren, verarbeiten wir Ihre Angaben (Name, E-Mail-Adresse, Inhalt der Nachricht) zur Bearbeitung Ihrer Anfrage. Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO, soweit die Anfrage mit einem Vertrag zusammenhängt, sonst Art. 6 Abs. 1 lit. f DSGVO. Wir löschen die Daten, wenn die Anfrage erledigt ist und keine gesetzlichen Aufbewahrungspflichten entgegenstehen. E-Mails werden über [E-MAIL-ANBIETER FÜR POSTFÄCHER] verarbeitet.

## 10. Nutzerkonto und Anmeldung

Für das Einstellen von Inseraten und das Senden von Nachrichten ist ein Nutzerkonto erforderlich. Wir verarbeiten: E-Mail-Adresse, Passwort (nur als sicherer Hash gespeichert; entfällt bei Social Login), Anzeigename, Rolle (Käufer/Verkäufer/beides), Kontotyp (privat/gewerblich), Land und Ort, Sprache, bevorzugte Anzeigewährung, Zeitzone, Maßsystem, Anmeldemethode, Zeitpunkt der Registrierung und der letzten Anmeldung.

Die Anmeldung läuft über **Supabase Auth** (Abschnitt 4.2). E-Mails zur Bestätigung der Adresse und zum Zurücksetzen des Passworts versenden wir über denselben SMTP-Versanddienst wie bei der Warteliste ([SMTP-ANBIETER]). <!-- mit Anschrift und Serverstandort --> Eine Sitzung bleibt **7 Tage** gültig.

- Rechtsgrundlage: Art. 6 Abs. 1 lit. b DSGVO.
- Speicherdauer: Bis zur Löschung des Kontos. Danach löschen wir die Daten innerhalb von **30 Tagen**, soweit keine gesetzlichen Aufbewahrungspflichten (z. B. § 147 AO, § 257 HGB) oder DSA-Pflichten (Abschnitt 13) entgegenstehen.

## 11. Anmeldung mit Google oder Apple (Social Login)

Sie können sich statt mit E-Mail und Passwort auch mit Ihrem Google- oder Apple-Konto registrieren und anmelden. Das ist freiwillig.

**Anbieter:**
- Google: Google Ireland Limited, Gordon House, Barrow Street, Dublin 4, Irland (für Nutzer im EWR und der Schweiz); Datenschutzerklärung: https://policies.google.com/privacy
- Apple: Apple Distribution International Limited, Hollyhill Industrial Estate, Hollyhill, Cork, Irland; Datenschutzrichtlinie: https://www.apple.com/legal/privacy/

**Ablauf und Datenflüsse:**
1. Wenn Sie auf „Mit Google anmelden“ bzw. „Mit Apple anmelden“ klicken, legen wir ein kurzlebiges Sicherheits-Cookie (PKCE, Abschnitt 6) an und leiten Sie zur Anmeldeseite des Anbieters weiter.
2. Dort melden Sie sich beim Anbieter an und bestätigen, welche Daten an Emporobot übermittelt werden. Dabei erfährt der Anbieter, dass Sie sich bei Emporobot anmelden möchten, und verarbeitet Ihre Daten in eigener Verantwortung nach seinen Bestimmungen.
3. Der Anbieter leitet Sie mit einem einmalig verwendbaren Code an Supabase Auth (Frankfurt) zurück. Supabase tauscht den Code gegen Ihre Anmeldedaten und legt Ihr Konto an bzw. meldet Sie an.
4. **Wir erhalten:** eine eindeutige Kennung Ihres Kontos beim Anbieter, Ihre E-Mail-Adresse und – soweit Sie es freigeben – Ihren Namen; bei Google ggf. die Adresse Ihres Profilbilds. Bei Apple können Sie Ihre E-Mail-Adresse verbergen; dann erhalten wir eine anonyme Weiterleitungsadresse von Apple. Apple übermittelt den Namen nur bei der ersten Anmeldung.
5. Wir erhalten **kein** Passwort Ihres Google- oder Apple-Kontos und keinen Zugriff auf weitere Daten dort. Wir übermitteln den Anbietern keine Daten über Ihre Aktivitäten auf Emporobot.

- Rechtsgrundlage: Art. 6 Abs. 1 lit. b DSGVO (Bereitstellung der von Ihnen gewählten Anmeldemethode für Ihr Nutzerkonto).
- Speicherdauer: wie beim Nutzerkonto (Abschnitt 10). Sie können die Verbindung jederzeit in Ihrem Google- bzw. Apple-Konto aufheben; dann ist eine Anmeldung bei uns per E-Mail und Passwort weiter möglich, nachdem Sie ein Passwort gesetzt haben.
- Drittlandübermittlung durch die Anbieter: Google LLC und Apple Inc. (USA) können Daten in den USA verarbeiten; beide sind nach dem EU-U.S. Data Privacy Framework zertifiziert. <!-- *(⚖️ PRÜFEN: Zertifizierungen bestätigen; Frage einer gemeinsamen Verantwortlichkeit nach Art. 26 DSGVO für die Weiterleitung zum Anbieter bewerten.)* -->

## 12. Partner- und Händlerangebote

<!-- [Später] -->

Partner- und Händlerangebote gibt es derzeit noch nicht. Dieser Abschnitt gilt ab ihrer Einführung.

Neben den Inseraten unserer Nutzer zeigen wir künftig Angebote von Partner-Shops (Affiliate-Programme) und von Händlern, die uns ihre Angebote als Datenfeed bereitstellen. Diese Angebote sind als **„Werbung“** bzw. **„Anzeige“** gekennzeichnet. Der Kauf findet ausschließlich auf der Website des jeweiligen Shops bzw. Händlers statt.

**Klickzählung über eine eigene Weiterleitung:** Wenn Sie ein solches Angebot anklicken, führt der Link zunächst über eine Weiterleitungsadresse auf unserem eigenen Server und von dort zum Shop. Dabei speichern wir: Angebot, Partner bzw. Händler, Zeitpunkt, Seite, von der Sie kamen. Ihre IP-Adresse speichern wir dabei **nicht**. Wir setzen dabei **keine Cookies** und lesen keine Informationen von Ihrem Endgerät aus. An den Shop übergeben wir lediglich eine nicht personenbezogene Klick- bzw. Kampagnenkennung, damit eine etwaige Provision uns zugeordnet werden kann.

- Zweck: Abrechnung von Provisionen, Erkennung von Klickbetrug, Statistik über die Nutzung der Angebote.
- Rechtsgrundlage: Art. 6 Abs. 1 lit. f DSGVO (berechtigtes Interesse an der Finanzierung der Plattform und an korrekter Abrechnung). § 25 TDDDG ist nicht betroffen, weil nichts auf Ihrem Endgerät gespeichert oder ausgelesen wird. <!-- *(⚖️ PRÜFEN)* -->
- Speicherdauer: 13 Monate; danach nur noch zusammengefasste Zahlen ohne Personenbezug.

**Nach der Weiterleitung:** Auf der Website des Shops bzw. Händlers und ggf. des Affiliate-Netzwerks gelten deren Datenschutzbestimmungen. Diese Anbieter können dort eigene Cookies setzen, um Ihren Kauf unserer Weiterleitung zuzuordnen; dafür sind sie selbst verantwortlich. Partner: <!-- [LISTE DER AFFILIATE-NETZWERKE / PARTNER-SHOPS mit Anschrift] -->

**Keine Partner-Pixel ohne Einwilligung:** Tracking-Pixel oder Skripte von Partnern oder Netzwerken binden wir auf Emporobot **nicht** ein. Sollten wir dies künftig tun wollen, geschieht das nur nach Ihrer vorherigen Einwilligung (Art. 6 Abs. 1 lit. a DSGVO, § 25 Abs. 1 TDDDG), die Sie jederzeit widerrufen können.

**Händler-Feeds:** Von Händlern, die Angebote per Feed liefern, verarbeiten wir die Firmen- und Kontaktdaten der Ansprechpartner sowie die Angebotsdaten zur Vertragsdurchführung (Art. 6 Abs. 1 lit. b DSGVO) und zur Erfüllung von Pflichten aus dem Digital Services Act (Art. 6 Abs. 1 lit. c DSGVO, Abschnitt 13).

## 13. Pflichten nach dem Digital Services Act und Verifizierung gewerblicher Verkäufer

**Nachverfolgbarkeit gewerblicher Verkäufer (Art. 30 DSA):** Von Unternehmern, die über Emporobot an Verbraucher in der EU verkaufen, erheben wir Name, Anschrift, Telefonnummer, E-Mail-Adresse, eine Kopie eines Ausweisdokuments oder eines anderen Identitätsnachweises, Zahlungskontodaten, ggf. Handelsregister und -nummer sowie eine Selbstbescheinigung, nur Produkte anzubieten, die dem EU-Recht entsprechen. Wir prüfen diese Angaben in zumutbarem Umfang, auch anhand frei zugänglicher amtlicher Datenbanken. Rechtsgrundlage: Art. 6 Abs. 1 lit. c DSGVO i. V. m. Art. 30 DSA; soweit wir dies als Kleinunternehmen freiwillig tun (Art. 29 DSA), Art. 6 Abs. 1 lit. f DSGVO (sicherer, vertrauenswürdiger Marktplatz). Speicherdauer: für die Dauer der Vertragsbeziehung und sechs Monate danach (Art. 30 Abs. 5 DSA), Ausweiskopien nur so lange wie für die Prüfung erforderlich. <!-- *(⚖️ PRÜFEN: Umfang der Ausweisprüfung, Schwärzung, ob ein externer Identifizierungsdienst eingesetzt wird.)* -->

**Meldungen und Moderation (Art. 16–18 DSA):** Wenn Sie einen Inhalt melden, verarbeiten wir Ihre Angaben (Name und E-Mail, sofern angegeben, Begründung, betroffener Inhalt). Wir informieren die betroffene Person über unsere Entscheidung und deren Gründe (Art. 17 DSA), nennen dabei aber nicht Ihren Namen, außer bei gemeldeten Verletzungen von geistigem Eigentum, wenn dies erforderlich ist. Bei Verdacht auf Straftaten, die eine Gefahr für Leben oder Sicherheit von Personen darstellen, sind wir verpflichtet, Strafverfolgungsbehörden zu informieren (Art. 18 DSA). Rechtsgrundlage: Art. 6 Abs. 1 lit. c DSGVO, ergänzend lit. f.

**Behördenanfragen:** Auf Anordnung von Behörden oder Gerichten geben wir Daten heraus, soweit wir dazu gesetzlich verpflichtet sind (Art. 6 Abs. 1 lit. c DSGVO, Art. 9 und 10 DSA).

<!-- **Steuerliche Meldepflichten:** [⚖️ PRÜFEN: Ob Emporobot als Plattformbetreiber im Sinne des Plattformen-Steuertransparenzgesetzes (PStTG, DAC7) Verkäuferdaten an das Bundeszentralamt für Steuern melden muss – spätestens in der Zahlungsphase mit Provision wahrscheinlich. Falls ja: Abschnitt mit Datenkategorien, Rechtsgrundlage Art. 6 Abs. 1 lit. c DSGVO i. V. m. PStTG und Aufbewahrung 10 Jahre ergänzen.] -->

## 14. Inserate, Nachrichten und Vermittlung

**Inserate:** Inhalte Ihrer Inserate (Titel, Beschreibung, Fotos, Zustandsstufe und Selbstauskunft wie Betriebsstunden, Baujahr, Firmware, Mängel, Akkuzustand, Preis und Währung, Standort auf Ortsebene, Versandoptionen) sowie Ihr Anzeigename und – bei gewerblichen Verkäufern – die Pflichtangaben zur Anbieterkennzeichnung sind **öffentlich weltweit sichtbar**. Ihre genaue Adresse zeigen wir nicht an, es sei denn, Sie sind gewerblicher Verkäufer und gesetzlich zur Angabe verpflichtet.

**Fotos ohne Standortdaten:** Hochgeladene Fotos bereiten wir auf unserem Server neu auf, bevor wir sie speichern. Dabei entfernen wir **alle Metadaten (EXIF), insbesondere GPS-Koordinaten**, Kameradaten und Aufnahmezeit, und prüfen das Ergebnis. Erst das bereinigte Bild wird in Supabase Storage (Frankfurt) abgelegt. Wir empfehlen trotzdem, keine Personen, Kennzeichen oder Adressen abzubilden.

**Nachrichten:** Nachrichten zwischen Käufern und Verkäufern speichern wir, um die Kommunikation zu ermöglichen. Wir lesen Nachrichten nicht anlasslos mit und setzen derzeit keine automatisierten Inhaltsfilter ein. Eine Einsicht erfolgt nur, wenn eine Nachricht gemeldet wird, ein konkreter Verdacht auf Betrug oder rechtswidrige Inhalte besteht oder wir gesetzlich dazu verpflichtet sind.

**Vermittelte Abschlüsse:** Wir speichern einen Vorgangsstatus (z. B. angefragt, vereinbart, als erledigt markiert, abgebrochen). In der aktuellen Phase wickeln Käufer und Verkäufer die Zahlung selbst ab; wir erhalten keine Zahlungsdaten.

**Weitergabe an den Vertragspartner:** Wenn Sie einen Kauf anbahnen, sehen Käufer und Verkäufer die Angaben, die Sie im Chat oder Vorgang teilen.

**Wechselkurse:** Umgerechnete Preise zeigen wir mit Kursen der Europäischen Zentralbank an, die unser Server abruft. Dabei werden keine personenbezogenen Daten übermittelt.

- Rechtsgrundlage: Art. 6 Abs. 1 lit. b DSGVO; für Sicherheits- und Missbrauchsprüfungen Art. 6 Abs. 1 lit. f DSGVO.
- Speicherdauer: Inserate bis zur Löschung durch Sie bzw. **12 Monate** nach Ablauf oder Verkauf; Nachrichten bis zur Löschung des Kontos bzw. **24 Monate** nach dem letzten Austausch.

## 15. Partner-Inspektion

<!-- [Später, optional] -->

Eine Partner-Inspektion ist derzeit **nicht verfügbar**. Ob und wann sie eingeführt wird, steht noch nicht fest. Bis dahin übermitteln wir keine Daten an Prüfer. Die folgende Beschreibung gilt erst ab der Einführung:

Wenn Sie als Verkäufer eine Inspektion durch einen Partner-Prüfer beauftragen, übermitteln wir die nötigen Angaben (Name, Kontaktdaten, Inserat, Standort des Geräts) an den von Ihnen gewählten Prüfer: [PARTNER-PRÜFER mit Anschrift]. Der Prüfer ist für seine Verarbeitung selbst verantwortlich. Der Prüfbericht wird mit Ihrem Inserat veröffentlicht, wenn Sie das wünschen. Rechtsgrundlage: Art. 6 Abs. 1 lit. b DSGVO.

## 16. Zahlungen über einen Zahlungsdienstleister

<!-- [Später, Platzhalter] -->

Emporobot wickelt derzeit **keine Zahlungen** ab; Käufer und Verkäufer vereinbaren die Zahlung direkt miteinander (Abschnitt 14). Ob und wann eine Zahlungsfunktion eingeführt wird, steht noch nicht fest. Die folgende Beschreibung gilt erst ab der Einführung:

Zahlungen über Emporobot wickelt [Stripe Payments Europe, Limited, 1 Grand Canal Street Lower, Grand Canal Dock, Dublin, D02 H210, Irland („Stripe“)] ab. Emporobot nimmt selbst keine Zahlungen entgegen. Stripe verarbeitet Zahlungsdaten sowie bei Verkäufern Identifizierungsdaten zur Erfüllung geldwäscherechtlicher Pflichten (KYC) in eigener Verantwortung. Wir erhalten nur Zahlungsstatus, Beträge und Referenzen. Stripe kann Daten auch in den USA verarbeiten. Datenschutzerklärung: https://stripe.com/de/privacy. Rechtsgrundlage: Art. 6 Abs. 1 lit. b und c DSGVO. Aufbewahrung von Buchungsbelegen: bis zu 8 bzw. 10 Jahre (§ 147 AO, § 257 HGB). <!-- *(⚖️ PRÜFEN: Rollenverteilung Stripe/Emporobot bei Connect, gemeinsame Verantwortlichkeit?)* -->

## 17. Empfänger und Drittlandübermittlung

Empfänger Ihrer Daten sind nur die genannten Dienstleister (Auftragsverarbeiter), andere Nutzer im beschriebenen Umfang sowie Behörden, soweit gesetzlich vorgeschrieben. Wir verkaufen keine personenbezogenen Daten.

Eine Übermittlung in Länder außerhalb des EWR erfolgt nur, wenn ein Angemessenheitsbeschluss (z. B. EU-U.S. Data Privacy Framework für zertifizierte Unternehmen) oder geeignete Garantien (EU-Standardvertragsklauseln, Art. 46 DSGVO) vorliegen. Das betrifft insbesondere: GitHub (USA<!--, Phase A -->), Supabase Pte. Ltd. (Singapur) mit ihren Unterauftragsverarbeitern in den USA (Standardvertragsklauseln, Abschnitt 4.2) sowie Google und Apple beim Social Login.

Da Emporobot ein weltweiter Marktplatz ist, sind öffentliche Inserate weltweit abrufbar, und Nachrichten können an Nutzer in Drittländern gehen; dies geschieht auf Ihre Veranlassung zur Vertragserfüllung (Art. 49 Abs. 1 lit. b DSGVO). <!-- *(⚖️ PRÜFEN.)* -->

## 18. Speicherdauer im Überblick

| Daten | Speicherdauer |
| --- | --- |
| Unbestätigte Warteliste-Einträge | 30 Tage |
| Bestätigte Warteliste | bis Widerruf oder 12 Monate nach Marktplatz-Start |
| Einwilligungsnachweis Warteliste | 3 Jahre nach Ende der Verarbeitung |
| Ratenbegrenzung (IP-Zähler) | 24 Stunden |
| Server-Logs der Web-Anwendung | 14 Tage |
| GitHub-Pages-Protokolle | durch GitHub festgelegt |
| Suchbegriffe und Filter | nicht gespeichert (nur in der Adresse) |
| Darstellung (`emporobot-theme`) | in Ihrem Browser, bis Sie sie ändern oder löschen |
| Datensicherungen bei Supabase | höchstens 7 Tage |
| Nutzerkonto nach Löschung | 30 Tage, vorbehaltlich gesetzlicher bzw. DSA-Pflichten |
| Angaben gewerblicher Verkäufer (Art. 30 DSA) | Vertragsdauer plus 6 Monate |
| Inserate | bis Löschung bzw. 12 Monate nach Ablauf oder Verkauf |
| Nachrichten | bis Kontolöschung bzw. 24 Monate nach letztem Austausch |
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

Wenden Sie sich dazu an [DATENSCHUTZ-E-MAIL].

**Beschwerderecht (Art. 77 DSGVO):** Sie können sich bei einer Datenschutz-Aufsichtsbehörde beschweren, insbesondere in dem Mitgliedstaat Ihres Aufenthalts, Arbeitsplatzes oder des mutmaßlichen Verstoßes. Für uns zuständig ist:
Landesbeauftragte für Datenschutz und Informationsfreiheit Nordrhein-Westfalen (LDI NRW), Kavalleriestraße 2–4, 40213 Düsseldorf, https://www.ldi.nrw.de

## 20. Pflicht zur Bereitstellung, Mindestalter

Die Bereitstellung der Daten ist für die Nutzung von Konto und Marktplatz erforderlich; ohne sie können Sie diese Funktionen nicht nutzen. Die Eintragung in die Warteliste und die Nutzung von Social Login sind freiwillig. Die Nutzung des Marktplatzes ist nur ab 18 Jahren gestattet.

## 21. Keine automatisierte Entscheidungsfindung

Wir treffen keine ausschließlich automatisierten Entscheidungen einschließlich Profiling im Sinne von Art. 22 DSGVO, die Ihnen gegenüber rechtliche Wirkung entfalten oder Sie in ähnlicher Weise erheblich beeinträchtigen. Die Reihenfolge von Suchergebnissen (Ranking) erläutern wir in den Nutzungsbedingungen, Abschnitt 14.

## 22. Datensicherheit

Wir verwenden TLS-Verschlüsselung (HTTPS), speichern Passwörter nur als Hash, schützen die Datenbank durch Zugriffsregeln auf Zeilenebene, trennen Test- und Produktionsdaten, entfernen Metadaten aus Fotos und lassen Datensicherungen verschlüsselt erstellen (Art. 32 DSGVO).

## 23. Nutzer außerhalb der EU

Emporobot ist weltweit erreichbar. Wir wenden die in dieser Erklärung beschriebenen Grundsätze und Rechte nach der DSGVO **auf alle Nutzerinnen und Nutzer gleichermaßen an**, unabhängig von ihrem Wohnort. Ihre Daten werden in der EU (Frankfurt am Main) gespeichert; zu Übermittlungen siehe Abschnitt 17.

- **Schweiz:** Es gilt zusätzlich das Schweizer Datenschutzgesetz (DSG). Sie können sich auch beim Eidgenössischen Datenschutz- und Öffentlichkeitsbeauftragten (EDÖB), https://www.edoeb.admin.ch, beschweren.
- **Vereinigtes Königreich:** Es gilt zusätzlich die UK GDPR. Sie können sich auch beim Information Commissioner's Office (ICO), https://ico.org.uk, beschweren.
- **Andere Länder (z. B. US-Bundesstaaten wie Kalifornien):** Wir verkaufen keine personenbezogenen Daten und geben sie nicht für kontextübergreifende Werbung weiter. Ihre Rechte auf Auskunft, Berichtigung und Löschung können Sie über [DATENSCHUTZ-E-MAIL] geltend machen.

<!-- *(⚖️ PRÜFEN: Ob ein Vertreter nach Art. 27 UK GDPR bzw. Art. 14 DSG nötig ist, sobald gezielt Nutzer in UK oder der Schweiz angesprochen werden; ob für einzelne Zielmärkte weitere Pflichtangaben (z. B. CCPA/CPRA, LGPD) gelten.)* -->

## 24. Änderungen

Wir passen diese Datenschutzerklärung an, wenn sich unser Angebot oder die Rechtslage ändert, insbesondere beim Übergang von der Vorschau zum Marktplatz, bei der künftigen Einführung von Partner- und Händlerangeboten und der Zahlungsfunktion. Es gilt die jeweils hier veröffentlichte Fassung.
