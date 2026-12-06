# Privacy Policy

As of 5 December 2026

## 1. Controller

The controller within the meaning of the General Data Protection Regulation (GDPR) is:

Hidro Youssef<br>
Sole proprietor (Einzelunternehmer)<br>
Waldburgstr. 32<br>
53177 Bonn<br>
Germany<br>
Email: support@emporobot.com

No data protection officer has been appointed because the requirements of Art. 37 GDPR and Section 38 of the German Federal Data Protection Act (BDSG) are not met. For data protection questions, write to us at support@emporobot.com.

## 2. Overview

Emporobot is a worldwide online marketplace for new and used robots. We process personal data only to the extent necessary for the website and the marketplace, to comply with legal obligations, on the basis of legitimate interests or with your consent.

- We use **no cookies**, including no analytics, tracking or advertising cookies. That is why we show no consent banner.
- We run our own audience measurement, without cookies, without storing anything on your device and without storing IP addresses (Section 8).
- We do not embed fonts, scripts or advertising from third parties, including no Google reCAPTCHA.
- Database, sign-in and image storage are located in a data centre in **Frankfurt am Main**; the website is delivered by IONOS in Germany.
- We do not sell personal data.

## 3. Legal bases

- **Art. 6(1)(a) GDPR:** consent, for example for the waiting list.
- **Art. 6(1)(b) GDPR:** contract or pre-contractual measures, for example user account, listings and purchase requests.
- **Art. 6(1)(c) GDPR:** legal obligations, for example under the Digital Services Act or tax and commercial law.
- **Art. 6(1)(f) GDPR:** legitimate interests, for example secure operation, audience measurement, error diagnosis, traceability of administrative actions and defence against spam and misuse.
- **Section 25(2) No. 2 TDDDG (German Telecommunications Digital Services Data Protection Act):** storing information on your device where strictly necessary for a service you requested.

## 4. Hosting and infrastructure

### 4.1 Website delivery: IONOS

The website emporobot.com is delivered by IONOS SE, Elgendorfer Str. 57, 56410 Montabaur, Germany, as processor (Art. 28 GDPR). Each request creates server log files with IP address, date and time, requested address, HTTP status code, amount of data transferred, referrer, browser and operating system.

- Purpose: delivering the website, error analysis and defence against attacks.
- Legal basis: Art. 6(1)(f) GDPR.
- Retention: at most 14 days, then deletion or anonymisation, unless a specific security incident requires longer retention.

### 4.2 Database, sign-in and file storage: Supabase

For sign-in (Supabase Auth), the database (PostgreSQL), file storage (Supabase Storage) and our server functions (Supabase Edge Functions) we use Supabase as processor (Art. 28 GDPR). Our contracting party is Supabase Pte. Ltd., 65 Chulia Street #38-02/03, OCBC Centre, Singapore 049513.

- **Location:** data centre in Frankfurt am Main (Amazon Web Services, region `eu-central-1`). The database, sign-in data, photos and backups are stored there.
- **Direct requests:** When listings and photos load and when you sign in, your browser calls the Supabase interface directly. Supabase processes your IP address and technical connection data. Photos may be delivered via Supabase's content delivery network.
- **Third countries:** Supabase is based in Singapore; the group and individual sub-processors are also based in the USA. Access from there, for example for support and operations, is possible. The basis is the EU Standard Contractual Clauses, which form part of the data processing agreement with Supabase (Art. 46(2)(c) GDPR).
- Sub-processors: https://supabase.com/legal/customer-resources/subprocessor-list
- Supabase privacy notice: https://supabase.com/privacy

### 4.3 Preview site on GitHub Pages

At hidrofiber.github.io/emporobot we run a preview of the interface via GitHub Pages. The provider is GitHub, Inc., 88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, USA. The preview only shows a sample catalogue labelled as sample data; marketplace accounts, listings and purchase requests do not run there. When you visit it, GitHub processes your IP address and technical connection data to deliver the page and for security reasons. GitHub determines how long it keeps these logs; we do not receive them.

- Legal basis: Art. 6(1)(f) GDPR.
- Third country: GitHub, Inc. is certified under the EU-U.S. Data Privacy Framework (adequacy decision of 10 July 2023, Art. 45 GDPR).
- Privacy notice: https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement

## 5. Fonts

We use the fonts "Space Grotesk" and "IBM Plex Sans". They are delivered with our website; there is no connection to Google or other font providers.

## 6. Storage on your device (Section 25 TDDDG)

We use no cookies. We only store or read information in your browser's storage (`localStorage` or `sessionStorage`) where this is strictly necessary for a service you requested (Section 25(2) No. 2 TDDDG); no consent is required for this. These values are not used for recognition or advertising.

| Name | Storage | Purpose | Retention |
| --- | --- | --- | --- |
| `emporobot-theme` | localStorage | Your chosen appearance (light, dark or system). Only created when you change the appearance. | until you change the setting or delete site data |
| `sb-nnejmawswuyllkzdxnik-auth-token` (split into `.0`, `.1` etc. for large values) | localStorage | Session after sign-in (Supabase Auth) | at most 7 days; deleted on sign-out |
| `emporobot-signed-in-at` | localStorage | Time of sign-in from which the 7-day period runs | at most 7 days; deleted on sign-out |
| `sb-nnejmawswuyllkzdxnik-auth-token-code-verifier` | localStorage | Security value during sign-in with Google (PKCE) | only during the sign-in process |
| `emporobot-auth-next` | sessionStorage | Page you return to after sign-in | until you return or close the tab |
| `emporobot-recovery-ready`, `emporobot-password-saved` | sessionStorage | Password reset flow | until completed or until you close the tab |
| `emporobot-admin-idle-at` | sessionStorage | Automatic sign-out from the admin area after inactivity; administrators only | until you close the tab |

The language is part of the address (`/de`, `/en`). The language and display currency of your account are stored in your profile.

The app ends your session in the browser after at most 7 days.

## 7. Search and filters

Search terms and filters are part of the search page address, for example `/en/suche?q=gripper`. We load published listings into your browser and apply search and filters there; we do not send the search term as a database query. If you open, reload or share a search address, it is part of the request to the server and may appear in the server log files (Section 4.1). Please therefore do not enter personal data in the search field. For audience measurement of search terms, see Section 8.

Legal basis: Art. 6(1)(f) GDPR (user-friendly, shareable search).

## 8. Cookieless audience measurement

We measure use of the website ourselves, without third parties. The measurement sets no cookies, stores nothing on your device and stores no IP address. It is switched off on the admin pages under `/admin`. Our server function `track` receives the data.

**Data collected:**

- page visited;
- origin: only the host name of the previously visited website, without path or parameters;
- campaign parameters from the address (`utm_source`, `utm_medium`, `utm_campaign`); we discard values containing an @ sign;
- country as a two-letter country code. We determine it in memory from the IP address using a bundled table (DB-IP Country Lite, "IP Geolocation by DB-IP", https://db-ip.com, licence CC BY 4.0) or, as a fallback, from the browser's time zone. Only the country code is stored;
- rough device type (mobile, tablet, desktop or unknown), derived from the user agent or window width, which we do not store;
- language of the page;
- internal search terms. We discard terms containing an @ sign or at least five digits; other terms are shortened to at most 50 characters;
- aggregated steps for the waiting list and listing creation (shown, started, completed).

**Pseudonymous counting:** In memory, we create a SHA-256 hash from a random value (salt) that changes daily, the IP address and the user agent. Older salts are deleted so that hashes from different days cannot be linked. Only the hash is stored together with the event. Recognisably automated requests are not stored.

**Legal basis:** Art. 6(1)(f) GDPR, our legitimate interest in measuring reach and improving the service. We do not access your device for this.

**Retention:** individual events at most 48 hours. After that, only daily totals remain for 24 months. Search terms appear in the daily totals only if the same term was searched at least twice on that day.

**Objection:** You can object to the measurement under Art. 21 GDPR (Section 20).

## 9. Waiting list

You can voluntarily join the waiting list to be informed about the launch and news of Emporobot.

- **Data:** email address and language. As proof of consent, we store the time, the version of the notice text (version identifier and checksum) and the status (unconfirmed or confirmed). We do not store IP address or user agent.
- **Legal basis:** your consent (Art. 6(1)(a) GDPR).
- **Double opt-in:** After you sign up, we send an email with a confirmation link. Only confirmation makes the sign-up effective. The link is valid for 48 hours and can be used once; we only store a hash of the link. We send at most one confirmation email per address in 24 hours.
- **Sending:** via the IONOS SE email server (Section 13), sender support@emporobot.com. Sign-up, confirmation and unsubscribe run via the server functions `waitlist-signup`, `waitlist-confirm` and `waitlist-unsubscribe`.
- **Withdrawal:** at any time with effect for the future, via the unsubscribe link in every email or by email to support@emporobot.com. Unsubscribing deletes the entry. The lawfulness of processing before withdrawal remains unaffected.
- **Retention:** We delete unconfirmed sign-ups after 7 days. We keep confirmed sign-ups until you withdraw consent or the purpose no longer applies.

## 10. Protection against spam and misuse

- **Honeypot:** The waiting list form contains a field invisible to humans. We discard entries in which it is filled in.
- **Limits:** We limit the number of purchase requests, notices and confirmation emails per period by account or email address. For the error log, we use the IP address only briefly in memory to limit the number of reports; we do not store it.

Legal basis: Art. 6(1)(f) GDPR (defence against spam, misuse and attacks).

## 11. Technical error log

For error diagnosis, we store technical error messages from the browser via our server function `log-error`, not on the admin pages. We store the message (at most 500 characters, with email addresses in it made unrecognisable), the path, the release version, the level, the time of first and last occurrence and the frequency. We do not store IP address or email address.

- Legal basis: Art. 6(1)(f) GDPR (error diagnosis and operational security).
- Retention: 30 days after the last occurrence of the same message.

## 12. Log of administrative actions

To keep our interventions traceable, for example approving or removing a listing, we log administrative actions: time, acting account, action, affected record, state before and after and a reason. The state before and after may contain personal data concerned by the action.

- Legal basis: Art. 6(1)(f) GDPR (traceability and security) and Art. 6(1)(c) GDPR where we must document moderation decisions.
- Retention: 3 years from the action.

## 13. Contact and email

If you write to us by email or via the contact form, we process your details (name, email address, content) to handle your request. The contact form opens your email program with a prepared message; the website itself stores nothing.

- Legal basis: Art. 6(1)(b) GDPR if the request relates to a contract, otherwise Art. 6(1)(f) GDPR; for notices and complaints under the Digital Services Act, Art. 6(1)(c) GDPR.
- Retention: We delete requests once they have been dealt with, at the latest after 3 years, unless statutory retention obligations apply.

All emails from and to support@emporobot.com, i.e. contact requests, waiting list emails, account emails and purchase request notifications, run encrypted (SMTPS) via the email service of IONOS SE, Elgendorfer Str. 57, 56410 Montabaur, Germany.

## 14. User account

You need a user account for listings and purchase requests. Registration and sign-in use email address and password via Supabase Auth (Section 4.2); alternatively you can sign in with Google (Section 15).

- **Data:** email address, password (only as a hash in Supabase Auth), display name, account type (private or dealer), country, language, display currency, time of registration and your acceptance of the Terms of Use. For dealers, also the provider details under the Terms of Use, Section 5.2.
- **Account emails:** To confirm your email address and to reset your password, Supabase Auth sends an email via IONOS (Section 13).
- **Legal basis:** Art. 6(1)(b) GDPR.
- **Deletion:** You can delete your account in the account settings by entering the word "LÖSCHEN" (German for "delete") as prompted. Our server function `delete-account` then immediately deletes the photos of your listings, the purchase requests you sent or that belong to your listings, your listings, your profile and your sign-in account. In notices you submitted with your account's email address, we replace name and email address; the notice itself is kept for the period stated in Section 17. Entries in the log of administrative actions lose the account identifier (Section 12).
- **Retention:** until the account is deleted. Statutory retention obligations remain unaffected.

## 15. Sign-in with Google

You can voluntarily sign in with your Google account. The provider is Google Ireland Limited, Gordon House, Barrow Street, Dublin 4, Ireland. If you choose "Sign in with Google", we redirect you to Google. Google processes your data there under its own responsibility and may also process it in the USA; Google LLC is certified under the EU-U.S. Data Privacy Framework. We receive your email address, a name where Google provides one and a technical identifier, but no password. We do not store a profile picture.

- Legal basis: Art. 6(1)(b) GDPR.
- Google privacy policy: https://policies.google.com/privacy

## 16. Listings, photos and purchase requests

**Listings:** The content of a published listing (title, description, photos, condition grade, self-disclosure, price and currency, country and town, shipping option) as well as your display name, account type and country are **publicly visible worldwide**. For dealers, the provider details under the Terms of Use, Section 5.2, are also publicly visible. For private sellers we show no street, postcode, email address or telephone number.

**Photos:** Your browser prepares photos before upload. We remove metadata (EXIF), in particular location data. Only then is the photo stored in Supabase Storage in Frankfurt. Please do not show people, licence plates or addresses.

**Purchase requests:** A purchase request contains the listing identifier, your account identifier, contact name, contact email, your message and your confirmation that Emporobot only acts as intermediary. Seller and buyer see the request in their inbox. Our server function `notify-purchase-request` notifies the seller by email with the listing title, contact name and message. The buyer only receives the seller's email address when the seller replies. The same account can send a purchase request for the same listing at most once every 10 minutes and at most 10 per hour.

**No payment:** We process no payment data. Contract, payment and handover remain between buyer and seller.

- Legal basis: Art. 6(1)(b) GDPR; for limiting misuse, Art. 6(1)(f) GDPR. Transfers to users outside the EEA take place at your request to initiate a contract (Art. 49(1)(b) GDPR).
- Retention: listings and photos until you delete the listing or your account. Purchase requests until the buyer's or seller's account is deleted.

## 17. Business sellers, notices and moderation (Digital Services Act)

**Dealer details:** We process dealers' provider details (Terms of Use, Section 5.2) to display them on the listing and to ensure traceability of traders. If we request evidence, such as a register extract, we keep it until 6 months after the end of the user agreement. Legal basis: Art. 6(1)(b) and (f) GDPR.

**Notices:** If you report a listing via the "Report" button, we store the listing identifier, report category, explanation, your name, your email address, your account identifier and your confirmation that the information is accurate to the best of your knowledge; you receive a reference number. We process notices sent by email or form with the details you provide. The affected user does not learn your name, except for reported infringements of intellectual property rights where this is necessary for clarification.

**Decisions and complaints:** We store our decision, its reasons and the related communication, including complaints.

- Legal basis: Art. 6(1)(c) GDPR in conjunction with Art. 16 to 18 DSA, additionally Art. 6(1)(f) GDPR.
- Retention: We delete notices, decisions and complaints at the latest 3 years after the case is closed. If there is a suspicion of a criminal offence under Art. 18 DSA, we transmit the necessary information to law enforcement authorities.

**Requests from authorities:** On the order of authorities or courts, we disclose data to the extent we are legally obliged to (Art. 6(1)(c) GDPR, Art. 9 and 10 DSA).

## 18. Recipients and third-country transfers

Recipients of your data are the processors named (IONOS, Supabase), other users to the extent described, Google when you sign in with Google, and authorities where we are legally obliged.

Transfers to countries outside the EEA only take place on the basis of an adequacy decision (Art. 45 GDPR), such as the EU-U.S. Data Privacy Framework for certified companies, appropriate safeguards such as the EU Standard Contractual Clauses (Art. 46 GDPR), or at your request, for example if you send a purchase request to a seller outside the EEA (Art. 49(1)(b) GDPR). This concerns Supabase (Section 4.2), GitHub (Section 4.3) and Google (Section 15). Public listings can be accessed worldwide.

## 19. Retention at a glance

| Data | Retention |
| --- | --- |
| Server log files at IONOS | at most 14 days |
| Audience measurement, individual events | at most 48 hours |
| Audience measurement, daily totals | 24 months |
| Technical error log | 30 days after the last occurrence |
| Log of administrative actions | 3 years |
| Waiting list, unconfirmed | 7 days |
| Waiting list, confirmed | until withdrawal or until the purpose no longer applies |
| Session in the browser | at most 7 days; deleted on sign-out |
| Appearance (`emporobot-theme`) | in your browser until you change or delete it |
| User account and profile | until the account is deleted |
| Listings and photos | until the listing or the account is deleted |
| Purchase requests | until the buyer's or seller's account is deleted |
| Evidence from dealers | until 6 months after the end of the user agreement |
| Notices, moderation decisions, complaints | at most 3 years after the case is closed |
| Contact requests | until dealt with, at most 3 years |

Where statutory retention obligations apply, we restrict processing instead of deleting.

## 20. Your rights

You have the right of access (Art. 15 GDPR), rectification (Art. 16 GDPR), erasure (Art. 17 GDPR), restriction of processing (Art. 18 GDPR) and data portability (Art. 20 GDPR). You can withdraw consent at any time with effect for the future (Art. 7(3) GDPR).

**Right to object (Art. 21 GDPR):** Where we process data on the basis of legitimate interests (Art. 6(1)(f) GDPR), you can object at any time on grounds relating to your particular situation. We will then no longer process the data unless we can demonstrate compelling legitimate grounds or the processing serves the establishment, exercise or defence of legal claims.

Please contact support@emporobot.com.

**Right to lodge a complaint (Art. 77 GDPR):** You can lodge a complaint with a data protection supervisory authority, in particular in the Member State of your habitual residence, place of work or place of the alleged infringement. The authority responsible for us is the State Commissioner for Data Protection and Freedom of Information of North Rhine-Westphalia (LDI NRW), Kavalleriestraße 2–4, 40213 Düsseldorf, Germany, https://www.ldi.nrw.de.

## 21. Obligation to provide data, minimum age

Without the data required for the account, you cannot use listings and purchase requests. The waiting list and sign-in with Google are voluntary. The marketplace is intended only for persons aged 18 and over.

## 22. No automated decision-making

We do not make solely automated decisions, including profiling, within the meaning of Art. 22 GDPR. Decisions on listings, notices and suspensions are taken by a person. The order of listings is explained in the Terms of Use, Section 14.

## 23. Data security

We transmit data encrypted (HTTPS or SMTPS), protect the database with row-level access rules, store passwords only as a hash and remove metadata from photos before upload. Supabase creates backups (Art. 32 GDPR).

## 24. Users outside the EU

Emporobot is accessible worldwide. We apply the GDPR principles and rights equally to all users. Your data is stored in the EU; for transfers, see Section 18.

- **Switzerland:** The Swiss Federal Act on Data Protection also applies. You can also complain to the Federal Data Protection and Information Commissioner (FDPIC), https://www.edoeb.admin.ch.
- **United Kingdom:** The UK GDPR also applies. You can also complain to the Information Commissioner's Office (ICO), https://ico.org.uk.
- **Other countries, such as US states like California:** We do not sell personal data and do not share it for cross-context behavioural advertising. You can exercise your rights of access, correction and deletion via support@emporobot.com.

## 25. Changes

We adapt this Privacy Policy when our service or the legal situation changes. The version published here applies. We inform you by email of material changes affecting your account.
