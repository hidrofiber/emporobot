# Privacy Policy

<!--
> **Draft v4 (ready for legal review), as of 2 December 2026. Do not publish as final without legal review.** Not legal advice. Based on Hidro's decisions of 29 Nov 2026, Felix's `technik-vorschlag-datenschutz.md` and `supabase-pruefung.md`, QA on PR #7 and the live state after PR #10 (commit f8e1557, 30 Nov 2026). Supplement of 1 December 2026: cookieless reach measurement, waitlist with double opt-in, error log and log of administrative actions, each aligned with the implemented code. Supplement of 2 December 2026: email-and-password account and Google, account mail and purchase enquiries via IONOS, image preparation in the browser, account deletion and notices aligned with the implemented code. Sections are marked **[Phase A]** = static export on GitHub Pages, **[Phase B]** = marketplace with Supabase (Frankfurt), **[Later]** = planned features. Before publishing, keep only processing that is actually active. Placeholders `[…]`: see `liste-platzhalter.md`. **⚖️ REVIEW** = have a lawyer check. In case of discrepancies, the German version prevails. *(⚖️ REVIEW: whether this precedence clause is effective towards consumers.)*
-->
In case of discrepancies, the German version prevails.
<!-- Legal review: whether this precedence clause is effective towards consumers. -->

Last updated: 2 December 2026

## 1. Controller

The controller within the meaning of the General Data Protection Regulation (GDPR) is:

Hidro Youssef<!-- [OPTIONAL: "Emporobot"] --><br>
Sole proprietor<br>
Waldburgstr. 32<br>
53177 Bonn<br>
Germany<br>
Email: support@emporobot.com

**Data protection officer:** None has currently been appointed, as the requirements of Art. 37 GDPR and Section 38 German Federal Data Protection Act (BDSG) are not met (as a rule, at least 20 persons permanently engaged in automated processing of personal data). <!-- *(⚖️ REVIEW: reassess as the marketplace grows.)* -->

## 2. Overview

Emporobot is a worldwide online marketplace for new and used robots. We process personal data only where necessary to provide the website and marketplace, to comply with legal obligations, or with your consent.

- We use **no** analytics, tracking or advertising cookies.
- We run our own reach measurement, without cookies, without local storage and without storing IP addresses, only when we switch it on (Section 6c). It is off on pages under `/admin`.
- We embed **no** third-party fonts or scripts such as Google Fonts or Google reCAPTCHA.
- If partner offers are displayed in the future, clicks on them may also be processed via our own redirect, without cookies and without partner pixels; no partner offers are currently displayed (see Section 12).
- Our database, login and image storage are located in a data centre in **Frankfurt am Main, Germany**<!-- (Phase B) -->.

## 3. Legal bases

- **Art. 6(1)(a) GDPR** – consent (e.g. waitlist) <!-- any future partner pixels -->
- **Art. 6(1)(b) GDPR** – contract or pre-contractual steps (e.g. user account, social login, marketplace features)
- **Art. 6(1)(c) GDPR** – legal obligation (e.g. Digital Services Act, tax and commercial law)
- **Art. 6(1)(f) GDPR** – legitimate interests (e.g. secure operation, reach measurement, error diagnosis, traceability of administrative actions, spam and abuse prevention) <!-- settlement of partner commissions -->
- **Section 25(1) German TDDDG** – consent for non-essential access to your device
- **Section 25(2) no. 2 TDDDG** – storing information on your device where strictly necessary

## 4. Hosting and infrastructure

### 4.1 Static export on GitHub Pages

A static export of the interface can be served via GitHub Pages, provided by GitHub, Inc., 88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, USA. The marketplace at emporobot.com is described separately in Section 4.3.

When a GitHub Pages site is visited, **GitHub logs and stores the visitor's IP address for security purposes**, regardless of whether you are signed in to GitHub. GitHub also processes technically necessary connection data (date and time, page requested, browser information) to deliver the page. GitHub's documentation does not state how long these logs are kept; retention is determined by GitHub. We do not receive these logs.

- Legal basis: Art. 6(1)(f) GDPR (legitimate interest in reliable, free provision of the static export).
- Third-country transfer: GitHub may process this data in the USA. GitHub, Inc. is certified (via Microsoft) under the EU-U.S. Data Privacy Framework (Commission adequacy decision of 10 July 2023, Art. 45 GDPR). <!-- *(⚖️ REVIEW: confirm certification status on dataprivacyframework.gov before publication.)* -->
- Cookies: GitHub sets no cookies when the static export is accessed (checked on 30 Nov 2026 without a GitHub login). That export loads no third-party content. It sets no cookies itself; for local storage of the display setting see Section 6, and for the session see Section 6b.
- GitHub privacy statement: https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement
<!-- *(⚖️ REVIEW: whether a data processing agreement with GitHub covers Pages visitor data for a free public repository, or whether GitHub should be presented as an independent controller.)* -->

On the marketplace at emporobot.com we store accounts, listings, purchase enquiries and reports, as described in Sections 10, 13 and 14. The static export on GitHub Pages, without a connected database, shows only an example catalogue labelled as sample data; that form then neither stores nor sends anything. A separate example catalogue is otherwise also labelled as sample data and is not an offer. The waitlist stores data only when we switch it on: then the email address, language and consent at Supabase, effective only after confirmation (Section 7 and Section 4.2). While it is off, the form stores nothing. Sign-in is with email and password and, in addition, with Google (Sections 10 and 11); the session is kept in the browser's localStorage, not in cookies (Section 6b). Reach measurement and the error log run only when we switch them on, and not on `/admin` (Section 6c and Section 8a).

### 4.2 Database, login and file storage: Supabase (Frankfurt)

> Draft – not yet legally reviewed

For authentication (Supabase Auth) and the database (PostgreSQL) we use Supabase as a processor under Art. 28 GDPR. File storage (Supabase Storage) runs with the same provider. The provider is **Supabase Inc.**

- **Location:** The servers are in **Frankfurt am Main** (Amazon Web Services, region `eu-central-1`). The database, login data and stored files are kept there. According to its own information, Supabase creates backups.
- **Processing:** Supabase processes this data on our behalf (Art. 28 GDPR).
- **Third-country transfer:** Whether personal data reaches a country outside the EEA, and on what basis that would be lawful, has not yet been reviewed. We do not present a transfer mechanism as agreed. <!-- *(⚖️ REVIEW: Supabase Inc. is based in the USA; basis e.g. standard contractual clauses under Art. 46(2)(c) GDPR – to be reviewed, not stated as fact.)* -->
- Sub-processor list: https://supabase.com/legal/customer-resources/subprocessor-list
- Supabase privacy policy: https://supabase.com/privacy

### 4.3 Server for the web application

<!-- [Phase B, placeholder] -->
<!-- [NOT YET DECIDED – insert once the host for the server parts of the web application has been chosen.] -->

The web application (page delivery, login callback, image upload, redirects to partner offers in the future) runs at IONOS SE, Elgendorfer Str. 57, 56410 Montabaur, Germany. Data processing under Art. 28 GDPR. Server log files are created: IP address, date and time, requested URL, HTTP status code, amount of data transferred, referrer, browser and operating system.

- Purpose: delivering the website, error analysis, defending against attacks.
- Legal basis: Art. 6(1)(f) GDPR.
- Retention: **14 days**, then deleted or anonymised unless a specific security incident requires longer retention.

<!--
### 4.4 [Phase B, placeholder] Additional content delivery network

[NOT YET DECIDED – insert only if a separate CDN is chosen in addition to the Supabase Storage CDN.] Provider: [CDN PROVIDER]. Processes IP address and connection data worldwide. Legal basis: Art. 6(1)(f) GDPR; data processing under Art. 28 GDPR; [third-country mechanism]. *(⚖️ REVIEW on selection.)*
-->

## 5. Fonts

We use the fonts "Space Grotesk" and "IBM Plex Sans" (SIL Open Font License), delivered together with our website. No connection is made to Google or other font providers.

## 6. Cookies and storage on your device (Section 25 TDDDG)

We only store information on your device or read it from there where strictly necessary for a service you have explicitly requested (Section 25(2) no. 2 TDDDG). No consent is required for this. We do not use analytics, marketing or tracking cookies, so we do not show a consent banner. Reach measurement (Section 6c) and the error log (Section 8a) use neither cookies nor `localStorage` or `sessionStorage`.

**Local storage:**

| Name | Type | Purpose | Retention |
| --- | --- | --- | --- |
| `emporobot-theme` | Your browser's local storage (localStorage), not a cookie | Remembers the display mode you chose (light, dark or system). Created **only when you actively change the display mode**. Contains only the value "light", "dark" or "system", no identifier. The value is not transmitted to us or third parties. | Until you change the setting or clear site data in your browser |

The language is part of the address (`/de`, `/en`); we set no cookie for it. <!-- *(⚖️ REVIEW: classification of the theme storage as "strictly necessary" for the service requested by the user under Section 25(2) no. 2 TDDDG.)* -->

We do not store session sign-in data in cookies, but in localStorage (Section 6b).

Language and display currency are stored in your user profile or in the address, not in cookies. Should we use services requiring consent in future (e.g. partner pixels, Section 12), we will obtain your consent beforehand and update this policy. <!-- *(⚖️ REVIEW: check the actual cookie list against the built app before go-live.)* -->

## 6a. Search and filters

Search terms and filters (e.g. category, condition, maker, price, payload, shipping, sorting, page) are kept **in the address of the search page** (e.g. `/en/suche?q=gripper&zustand=gut`). On the marketplace we load published listings from the database into your browser and apply search and filters there. We do not send the search term as a database query. We use neither cookies nor local storage for it. When you switch language, search term and filters stay in the address. A separate example catalogue is labelled as sample data and is not an offer.

When reach measurement is switched on (Section 6c), the search term may also be stored as an event. Before storing it we filter it against personal data. We do not store the filter values in that measurement.

If you open a search address directly, reload it, bookmark it or share it, it is part of the request to the server and may appear in its logs (for the static export at GitHub, Section 4.1; on the marketplace at the app host, Section 4.3). Please therefore do not enter personal data in the search field. Legal basis: Art. 6(1)(f) GDPR (user-friendly, shareable search).

## 6b. Session after sign-in

> Draft – not yet legally reviewed

After sign-in, the app ends the session in your browser after at most 7 days. The page checks this on your device. It is not a lifetime limit at the provider.

For this we store technically necessary sign-in data in the browser's localStorage: the session token and the time of sign-in (Section 25(2) no. 2 TDDDG, strictly necessary). We do not use cookies for this. On sign-out we delete this data.

| Name | Type | Purpose | Retention |
| --- | --- | --- | --- |
| `sb-nnejmawswuyllkzdxnik-auth-token` (split into `.0`, `.1` … for large values) | localStorage, not a cookie | Session token for sign-in (Supabase Auth) | at most **7 days**, then the browser ends the session; deleted on sign-out |
| `emporobot-signed-in-at` | localStorage, not a cookie | Time of sign-in, from which the period of at most 7 days runs | at most **7 days**; deleted on sign-out |
| `sb-nnejmawswuyllkzdxnik-auth-token-code-verifier` (and variants with `-flow-…`) | localStorage, not a cookie | Security value only during sign-in with Google (PKCE) | only during the sign-in process, then deleted |

## 6c. Cookieless usage and reach measurement

> Draft – not yet legally reviewed

We measure use of the website ourselves. This is not tracking by a third party. Measurement stays off until we switch it on. While it is off, the browser sends nothing. It is also off on the administration pages: `/admin`, `/de/admin` and `/en/admin`, including a static-export path in front and a trailing slash.

The measurement sets **no cookies**, writes nothing to `localStorage` or `sessionStorage` and stores **no IP address**.

**Data recorded** once measurement is switched on. The browser then sends page views on its own. Search terms and funnel steps are sent only when that page reports the event:

- the page or path visited
- the referrer: only the hostname of the previous website, without path and without parameters. Our own addresses (`emporobot.com`, `www.emporobot.com` and the static export on GitHub Pages) are not counted as a referrer
- campaign parameters from the address (`utm_source`, `utm_medium`, `utm_campaign`), where present. We do not keep values that contain an @ sign
- the country as a two-letter country code. We determine the code in memory: public IPv4 addresses are looked up in a table shipped with the software (DB-IP Country Lite, IPv4 only, "IP Geolocation by DB-IP", https://db-ip.com, licence CC BY 4.0, https://creativecommons.org/licenses/by/4.0/). The table is not fetched from the internet when you visit. If there is no public IPv4 address, or it is private, IPv6 or not in the table, we use the browser time zone (IANA time zone database). We store only the country code, or nothing. We do not store the time zone itself
- the coarse device type: mobile, tablet, desktop or unknown. Derived from the user agent, or from the window width if the user agent does not say. We do not store the user agent or the window width
- the language of the page
- internal search terms, only for a search event. We drop terms that contain an @ sign or at least five digits, so that email addresses and long numbers are not kept. The remaining term is shortened, put in lower case and limited to 50 characters
- aggregated funnel steps for the waitlist (view, signup, confirmation) and for a listing (view, start of creation, publication)

**Pseudonymous counting:** In the memory of the edge function we build a SHA-256 hash from a salt that rotates daily, the IP address and the user agent. The salt changes each UTC day; older salts are deleted. The salt is a random value with no personal reference. The IP address is not written to the database and is not logged. We store the hash, and only together with the raw event. We do not store known automated requests. Page views are accepted by the function `track`.

**Legal basis:** Art. 6(1)(f) GDPR, our legitimate interest in operating the website, measuring reach and improving the service. For this measurement we do not store anything on your device or read anything from it.

**Retention:**

- Raw events at most 48 hours after the time of the event, then deleted.
- Daily totals and daily funnels for 24 months. A search term appears in the daily totals only from at least two occurrences of the same term on that day. Other values (path, referrer, campaign parameters, country, device type, language, overall total) and the funnel steps are kept as counts; a value with no hits on that day is not created. Daily totals count page views and distinct pseudonymous hashes. For search terms they count the searches. Funnels count distinct pseudonymous hashes per step.

**Place of processing:** Supabase in the EU region Frankfurt am Main (`eu-central-1`), processing under Art. 28 GDPR (Section 4.2).

## 7. Waitlist

> Draft – not yet legally reviewed

You can voluntarily join the waitlist to be notified when Emporobot launches. We do not use an external newsletter service for this. While signup and mail sending are not switched on, the form stores nothing and no email is sent.

**Data processed:** email address and the chosen language (`de` or `en`).

**Purpose:** notification of the launch of Emporobot.

**Legal basis:** your consent, Art. 6(1)(a) GDPR. Without that consent we do not create an entry.

**Record of consent:** We store the time, the version of the notice text (version identifier and checksum of the wording shown, not the wording again in plain text) and the status. The status is unconfirmed or confirmed. Unsubscribing deletes the entry.

**Double opt-in:** After you sign up we send a confirmation email with a one-time link. The signup becomes effective only when you confirm that link. The link is valid for 48 hours and can be used only once. We store only a hash of the link, not the link in plain text. The same email contains an unsubscribe link.

**Sending:** The email is sent by IONOS SE, Elgendorfer Str. 57, 56410 Montabaur, Germany. The sender is support@emporobot.com. Transmission is encrypted via SMTPS. We do not use another sending service for this. Signup, confirmation and unsubscription run through the functions `waitlist-signup`, `waitlist-confirm` and `waitlist-unsubscribe`.

**Withdrawal and unsubscription:** You may withdraw your consent at any time with effect for the future. The unsubscribe link in the email is enough, or a message to support@emporobot.com (Section 1). The unsubscribe link deletes the entry. The lawfulness of processing before withdrawal remains unaffected.

**Retention:** We delete unconfirmed signups and any legacy data without consent after 7 days. The relevant time is the time of consent or, if none is stored, the time of entry. We do not email such legacy data. Confirmed entries remain stored until you withdraw or unsubscribe, or until the purpose ends, meaning notification of the launch is no longer required.

**Location:** Supabase, Frankfurt am Main (Section 4.2). We do not store an IP address or a user agent for the waitlist. We send at most one confirmation email per address within 24 hours. We also cap the total number of confirmation emails per hour. We do not store an IP address for that.

## 8. Spam and abuse protection

The waitlist (Section 7) accepts signups through our server function, not by the browser writing directly into the database. We do not store an IP address or a user agent for this.

- **Honeypot:** a field invisible to humans that automated programs fill in. We discard such entries. No additional data is collected.
- **Limiting by IP address:** Limiting requests by IP address is not in use. If we limit requests on our own server by IP address in the future, we count them in a short time window and then discard the IP address used for that.
<!-- [OPTIONAL, only if enabled] Friendly Captcha: In case of increased abuse we use Friendly Captcha by Friendly Captcha GmbH, Am Anger 3–5, 82237 Wörthsee, Germany. Your browser solves a computational puzzle; your IP address (for abuse detection) and technical browser data are transmitted to the provider. According to the provider, Friendly Captcha uses no cookies and no tracking. We use the EU (Germany) server location. Data processing under Art. 28 GDPR. Privacy information: https://friendlycaptcha.com/privacy/gdpr/ -->
- We do **not** use Google reCAPTCHA.

Legal basis: Art. 6(1)(f) GDPR (legitimate interest in preventing spam, abuse and attacks).

## 8a. Technical error log

> Draft – not yet legally reviewed

For error diagnosis and operational security we log technical error messages from the browser. This happens only when reach measurement is switched on (Section 6c), and not on the administration pages under `/admin`. They are accepted by the function `log-error`.

We store the message, shortened to at most 500 characters, the path concerned, the release identifier where one is set, the time of the first and the last occurrence, the level (warning, error or severe failure) and how often the same message occurred that day. Email addresses that appear in the message are made unrecognisable. There is no column for an IP address and no column for an email address. The IP address is used at most in memory to limit the number of messages, and is not stored.

Legal basis: Art. 6(1)(f) GDPR (legitimate interest in error diagnosis and operational security).

Retention: deletion 30 days after the last occurrence of the same message.

Location: Supabase, Frankfurt am Main (`eu-central-1`, Section 4.2).

## 8b. Log of administrative actions

> Draft – not yet legally reviewed

So that administrative actions remain traceable and the service can be operated securely, we log those actions. This log is not a count of visitors.

We store the time, the identifier of the account that acted, the type of sign-in, the action, the table concerned, the record concerned, the state before and after, and a reason where one was given. If the account is deleted, the identifier is removed; the rest of the row remains. The state before and after can contain the personal data the action concerned. We do not store an IP address in this log.

Legal basis: Art. 6(1)(f) GDPR (legitimate interest in traceability and security).

Retention: 3 years after the time of the action, then deletion. More recent entries remain.

Location: Supabase, Frankfurt am Main (`eu-central-1`, Section 4.2).

## 9. Contacting us

If you contact us by email or contact form, we process your details (name, email address, message content) to handle your enquiry. Legal basis: Art. 6(1)(b) GDPR where the enquiry relates to a contract, otherwise Art. 6(1)(f) GDPR. We delete the data once the enquiry is resolved unless statutory retention obligations apply. Emails, including waitlist emails (Section 7), account emails for confirmation and password reset (Section 10) and the notification of a purchase enquiry (Section 14), are processed by IONOS SE, Elgendorfer Str. 57, 56410 Montabaur, Germany. The sender is support@emporobot.com.

## 10. User account and login

A user account is required to post listings and send purchase enquiries. Registration and sign-in use an email address and a password via **Supabase Auth** (Section 4.2). You can also sign in with Google (Section 11).

We process: email address, the password only as a hash at Supabase Auth, display name, account type (private or business), country, language, preferred display currency and the time of registration. For businesses, if you enter them, company name and VAT identification number as well. Both are optional. The profile does not ask for a street, telephone number, copy of an identity document, payment account or trade register. The profile form does not ask for a city.

We do not store the password in plain text in our application database. Supabase Auth stores it only as a hash.

To confirm the email address and to reset the password, Supabase Auth sends an email. The sender is support@emporobot.com. Sending runs through the SMTP service of IONOS SE, Elgendorfer Str. 57, 56410 Montabaur, Germany. We use the same sender address for the waitlist (Section 7) and for the notification of a purchase enquiry (Section 14).

The app ends the session in your browser after at most **7 days** (Section 6b).

**Account deletion (Art. 17 GDPR):** You can request deletion in the account. You confirm the word “DELETE” and the consequences. The function `delete-account` then carries out the deletion. The last owner account cannot be deleted. Otherwise we delete the photos of your listings in file storage, the purchase enquiries in which you are the buyer or which belong to your listings, your listings, the profile and the auth account. We do not delete reports; we replace the name and email address where they match the account email (Section 13). No additional waiting period after deletion is implemented. Statutory retention duties remain unaffected.

- Legal basis: Art. 6(1)(b) GDPR.
- Retention: until deletion of the account as described above. Statutory retention duties (e.g. Section 147 of the German Fiscal Code, Section 257 of the German Commercial Code) and duties under the Digital Services Act (Section 13) remain unaffected.

## 11. Sign in with Google (Social Login)

> Draft – not yet legally reviewed

You can also sign in with your Google account and create a user account. Sign-in with Google is voluntary. Sign-in with email and password is described in Section 10.

**Provider:** Google Ireland Limited, Gordon House, Barrow Street, Dublin 4, Ireland. Privacy policy: https://policies.google.com/privacy

**Data transmitted:** email address, a name where Google provides one, and a technical user identifier. We do not store a profile picture.

**Purpose:** sign-in and user account.

**Legal basis:** Art. 6(1)(b) GDPR.

If you choose "Sign in with Google", we redirect you to Google's sign-in page. Google processes your data there as an independent controller. We do not receive the password of your Google account. The session afterwards is kept in localStorage and not in a cookie (Section 6b).

We do not currently offer sign-in with Apple.

## 12. Partner and merchant offers

<!-- [Later] -->

Partner and merchant offers do not exist yet. This section applies from their introduction.

In addition to our users' listings, we will show offers from partner shops in the future (affiliate programmes) and from merchants who provide their offers as a data feed. These offers are labelled **"Advertisement"** ("Werbung"/"Anzeige"). The purchase takes place exclusively on the website of the respective shop or merchant.

**Click counting via our own redirect:** When you click such an offer, the link first passes through a redirect address on our own server and from there to the shop. In the future we store: offer, partner or merchant, time, the page you came from. We do **not** store your IP address. We set **no cookies** and read no information from your device. We pass only a non-personal click or campaign identifier to the shop so that any commission can be attributed to us.

- Purpose: settlement of commissions, detection of click fraud, statistics on use of offers.
- Legal basis: Art. 6(1)(f) GDPR (legitimate interest in financing the platform and in correct settlement). Section 25 TDDDG does not apply because nothing is stored on or read from your device. <!-- *(⚖️ REVIEW)* -->
- Retention: 13 months; thereafter only aggregated figures without personal reference.

**After the redirect:** The privacy policies of the shop or merchant and, where applicable, of the affiliate network apply on their websites. These providers may set their own cookies there to attribute your purchase to our redirect; they are responsible for this themselves. Partners: <!-- [LIST OF AFFILIATE NETWORKS / PARTNER SHOPS with address] -->

**No partner pixels without consent:** We do **not** embed tracking pixels or scripts of partners or networks on Emporobot. Should we wish to do so in future, this will only happen with your prior consent (Art. 6(1)(a) GDPR, Section 25(1) TDDDG), which you may withdraw at any time.

**Merchant feeds:** For merchants supplying offers by feed in the future, we process company data and contact persons' details as well as offer data to perform the contract (Art. 6(1)(b) GDPR) and to comply with Digital Services Act obligations (Art. 6(1)(c) GDPR, Section 13).

## 13. Digital Services Act obligations and verification of business sellers

**Traceability of traders (Art. 30 DSA):** In the profile we record the account type (private or business), the display name, the country and the language. Businesses may optionally enter a company name and a VAT identification number. On a published listing, display name, account type, country and, for businesses, company name and VAT identification number can appear publicly. We do not publish email, telephone, street or role beyond that. The profile form does not ask for further evidence, such as proof of identity or of a business under Art. 30 DSA. We may request such evidence on demand or as part of reviewing a listing. The profile does not store a copy of an identity document, payment-account details or a register certificate. Where we actually receive information under Art. 30 DSA, the legal basis is Art. 6(1)(c) GDPR where that provision applies to us, otherwise Art. 6(1)(f) GDPR. Emporobot is a micro enterprise; Art. 30 to 32 DSA are not mandatory under Art. 29 DSA. Review of a listing is not an inspection of the goods. <!-- *(⚖️ REVIEW: scope of any later identity check, redaction, and whether an external identification service is used. Art. 30(5) DSA names the contractual term plus six months for information actually collected; no such period is implemented in the system.)* -->

**Notices and moderation (Art. 16–18 DSA):** A report about a published listing is possible only when signed in. We store the listing identifier, the report category, the statement, your name, your email address, your confirmation that the information is accurate to the best of your knowledge, and your account identifier. The function is called `submit_content_report`. You receive a reference number. We inform the affected person of our decision and its reasons (Art. 17 DSA) without disclosing your name, except for reported intellectual property infringements where necessary. When your account is deleted, we replace, in reports whose email address matches the account email, the name with the fixed value “Anonym” and the email address with an undeliverable substitute address. We do not delete the report itself. If the listing concerned is deleted, the report remains stored and the link to the listing is removed. No automatic deletion period for reports is implemented. Where we suspect criminal offences involving a threat to life or safety, we are obliged to inform law enforcement (Art. 18 DSA). Legal basis: Art. 6(1)(c) GDPR, additionally (f).

**Authority requests:** We disclose data on orders of authorities or courts where legally required (Art. 6(1)(c) GDPR, Art. 9 and 10 DSA).

<!-- **Tax reporting:** [⚖️ REVIEW: whether Emporobot must report seller data to the German Federal Central Tax Office under the Platform Tax Transparency Act (PStTG, DAC7).] -->

## 14. Listings, messages and intermediation

**Listings:** The content of your listings (title, description, photos, condition grade and self-declaration such as operating hours, year of manufacture, defects, price and currency, country and place, shipping option), your display name and – for businesses – company name and VAT identification number where you entered them, are **publicly visible worldwide** once the listing is published. We do not display a street. A postal code may be stored on the listing; the public catalogue does not show it.

**Photos without location data:** We prepare photos **in your browser** before they are uploaded to Supabase Storage. In doing so we remove metadata (EXIF), in particular location data, and bake the visible pixels to the capture orientation. A 90-degree rotation also happens in your browser. We do not prepare the photos on our server. Only the file produced in this way is stored in Supabase Storage (Frankfurt). We still recommend not showing people, licence plates or addresses.

**Purchase enquiries and inbox:** A purchase enquiry is possible only when signed in and only for a published listing of another person. We store the listing identifier, your account identifier, the contact name, the contact email, the message and your confirmation that Emporobot only introduces the parties. The form does not ask for a delivery country or a separate price proposal. The purpose is to introduce buyer and seller. Buyer and seller see the enquiry in their inbox, including contact name, contact email, message, status and listing. The seller can set the status to open, replied or closed. The seller's email address is not stored on the purchase enquiry. There is no chat. The same account can store a purchase enquiry for the same listing at most every 10 minutes and at most 10 purchase enquiries in one hour.

The function `notify-purchase-request` notifies the seller by email where sending is configured. The email states the listing title, the contact name and the message and links to the inbox. The sender is support@emporobot.com. Sending runs encrypted via SMTP on port 465 at IONOS SE. If sending fails or is not configured, the purchase enquiry remains stored. No payment processing arises.

**No payment:** We do not store payment data and we do not offer an escrow service. Contract, payment and handover remain between buyer and seller.

**Exchange rates:** The marketplace does not convert prices by retrieving rates from the European Central Bank. Fixed sample rates belong to the labelled example catalogue. We do not transmit personal data to a rate source for this.

- Legal basis: Art. 6(1)(b) GDPR; for limiting abuse Art. 6(1)(f) GDPR.
- Retention: listings and photos until you delete the listing or the account. Purchase enquiries until account deletion removes them (Section 10). Automatic deletion after a fixed number of months is not implemented.

## 15. Partner inspection

<!-- [Later, optional] -->

Partner inspection is currently **not available**. Whether and when it will be introduced has not been decided. Until then we transmit no data to inspectors. The following description applies only from its introduction:

If we offer an inspection by a partner inspector in the future, we would transmit the necessary details (name, contact details, listing, location of the device) to the inspector you selected. There is currently no partner inspector. The inspector would be an independent controller. The inspection report would be published with your listing if you wish. The legal basis would then be Art. 6(1)(b) GDPR.

## 16. Payments via a payment service provider

<!-- [Later, placeholder] -->
<!-- [Insert only once the payment phase is activated.] -->

Emporobot currently processes **no payments**; buyers and sellers agree payment directly with each other (Section 14). Whether and when a payment function will be introduced has not been decided. The following description applies only from its introduction:

If we process payments via Emporobot in the future, that would be done by a payment service provider that has not yet been chosen. Payments do not currently go through Emporobot; buyers and sellers settle them directly. The legal basis would then be Art. 6(1)(b) and (c) GDPR. Accounting records would be retained for up to 8 or 10 years. <!-- *(⚖️ REVIEW: allocation of roles once a payment service provider is chosen.)* -->

## 17. Recipients and third-country transfers

Recipients of your data are only the service providers named (processors), other users as described, and authorities where legally required. We do not sell personal data.

Transfers outside the EEA take place only on the basis of an adequacy decision (e.g. EU-U.S. Data Privacy Framework for certified companies) or appropriate safeguards (EU Standard Contractual Clauses, Art. 46 GDPR). This concerns in particular GitHub (USA<!--, Phase A -->). For Supabase Inc. a third-country transfer is still to be reviewed (Section 4.2). When you sign in with Google, the provider may process data (Section 11). We process reach measurement, the error log, the log of administrative actions, accounts, listings, purchase enquiries, reports and the waitlist at Supabase in Frankfurt (Sections 4.2, 6c, 7, 8a, 8b, 10, 13 and 14). Waitlist emails, account emails and the purchase-enquiry notification are sent by IONOS SE in Germany (Sections 7, 10 and 14).

As Emporobot is a worldwide marketplace, public listings are accessible worldwide and messages may go to users in third countries; this happens at your request for the performance of a contract (Art. 49(1)(b) GDPR). <!-- *(⚖️ REVIEW.)* -->

## 18. Retention overview

| Data | Retention |
| --- | --- |
| Waitlist, unconfirmed, including legacy data without consent | 7 days, then deletion. Legacy data without consent is not emailed |
| Waitlist, confirmed (email address, language, consent) | until withdrawal, unsubscription or until the purpose ends |
| Reach measurement, raw events | at most 48 hours |
| Reach measurement, daily totals and funnels | 24 months. Search terms in the daily totals only from two occurrences on the same day |
| Technical error log | 30 days after the last occurrence |
| Log of administrative actions | 3 years |
| Session in localStorage (session token, time of sign-in) | at most 7 days, ended in the browser; deleted on sign-out |
| Limiting requests by IP address | not in use at present; if we introduce it in the future, only for the duration of the check |
| Web application server logs | 14 days |
| GitHub Pages logs | determined by GitHub |
| Search term and filters in the address | not kept as a separate file. The search term may also be kept in reach measurement when that measurement is switched on (Section 6c) |
| Display mode (`emporobot-theme`) | in your browser until you change or delete it |
| Supabase backups | created according to Supabase's own information |
| User account after deletion | with the function `delete-account`: auth account, profile, listings, photos and purchase enquiries. No additional waiting period. Reports remain with the name and email replaced. Statutory duties remain unaffected |
| Business seller profile details | until account deletion. The form stores account type, country, optional company name and optional VAT identification number. It does not store further evidence under Art. 30 DSA |
| Listings and photos | until you delete the listing or the account. An automatic period in months is not implemented |
| Purchase enquiries | until account deletion removes them. An automatic period in months is not implemented |
| Click data for partner/merchant offers in the future | 13 months, then aggregated figures only |
| Accounting records (payment/commission phase only) | 6 years (Section 257 HGB) or 8/10 years (Section 147 AO) |

Thereafter we delete the data, or restrict processing where statutory retention obligations apply.

## 19. Your rights

You have the right to access (Art. 15 GDPR), rectification (Art. 16), erasure (Art. 17), restriction of processing (Art. 18), data portability (Art. 20), and to withdraw consent with effect for the future (Art. 7(3)).

**Right to object (Art. 21 GDPR):** Where we process data on the basis of legitimate interests (Art. 6(1)(f) GDPR), you may object at any time on grounds relating to your particular situation. We will then stop processing unless we can demonstrate compelling legitimate grounds or the processing serves the establishment, exercise or defence of legal claims.

Contact: support@emporobot.com.

**Right to lodge a complaint (Art. 77 GDPR):** You may complain to a supervisory authority, in particular in the Member State of your residence, workplace or the alleged infringement. Our competent authority is: Landesbeauftragte für Datenschutz und Informationsfreiheit Nordrhein-Westfalen (LDI NRW), Kavalleriestraße 2–4, 40213 Düsseldorf, Germany, https://www.ldi.nrw.de

## 20. Obligation to provide data, minimum age

Providing data is necessary to use the account and marketplace; without it you cannot use these functions. Joining the waitlist is voluntary. Sign-in with Google is an additional voluntary option alongside email and password. Use of the marketplace is permitted only from the age of 18.

## 21. No automated decision-making

We do not make decisions based solely on automated processing, including profiling, within the meaning of Art. 22 GDPR that produce legal effects concerning you or similarly significantly affect you. The order of search results (ranking) is explained in the Terms of Use, Section 14.

## 22. Data security

We use TLS encryption (HTTPS), protect the database with row-level access rules, separate test and production data and remove metadata from photos in the browser before they are uploaded (Section 14). We transmit waitlist emails, account emails and the purchase-enquiry notification encrypted (Sections 7, 10 and 14). Supabase Auth stores passwords only as a hash. According to its own information, Supabase creates backups (Art. 32 GDPR).

## 23. Users outside the EU

Emporobot is accessible worldwide. We apply the principles and rights under the GDPR described in this policy **equally to all users**, regardless of where they live. Your data is stored in the EU (Frankfurt am Main); for transfers see Section 17.

- **Switzerland:** The Swiss Federal Act on Data Protection (FADP) also applies. You may also complain to the Federal Data Protection and Information Commissioner (FDPIC), https://www.edoeb.admin.ch.
- **United Kingdom:** The UK GDPR also applies. You may also complain to the Information Commissioner's Office (ICO), https://ico.org.uk.
- **Other countries (e.g. US states such as California):** We do not sell personal data or share it for cross-context behavioural advertising. You can exercise your rights of access, correction and deletion via support@emporobot.com.

<!-- *(⚖️ REVIEW: whether a representative under Art. 27 UK GDPR or Art. 14 FADP is needed once users in the UK or Switzerland are specifically targeted; whether further mandatory information applies for individual target markets (e.g. CCPA/CPRA, LGPD).)* -->

## 24. Changes

We will update this privacy policy when our service or the law changes, in particular for reach measurement, the waitlist, accounts and purchase enquiries, and when introducing partner and merchant offers or a payment function in the future. The version published here applies.
