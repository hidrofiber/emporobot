# Privacy Policy

<!--
> **Draft v3 (ready for legal review), as of 30 Nov 2026. Do not publish as final without legal review.** Not legal advice. Based on Hidro's decisions of 29 Nov 2026, Felix's `technik-vorschlag-datenschutz.md` and `supabase-pruefung.md`, QA on PR #7 and the live state after PR #10 (commit f8e1557, 30 Nov 2026). Sections are marked **[Phase A]** = preview on GitHub Pages, **[Phase B]** = marketplace with Supabase (Frankfurt), **[Later]** = planned features. Before publishing, keep only processing that is actually active. Placeholders `[…]`: see `liste-platzhalter.md`. **⚖️ REVIEW** = have a lawyer check. In case of discrepancies, the German version prevails. *(⚖️ REVIEW: whether this precedence clause is effective towards consumers.)*
-->
In case of discrepancies, the German version prevails.
<!-- Legal review: whether this precedence clause is effective towards consumers. -->

Last updated: [DATE OF PUBLICATION]

## 1. Controller

The controller within the meaning of the General Data Protection Regulation (GDPR) is:

Hidro Youssef<!-- [OPTIONAL: "Emporobot"] --><br>
Sole proprietor<br>
[STREET AND NUMBER]<br>
[POSTCODE] Bonn<br>
Germany<br>
Email: [PRIVACY EMAIL]<br>
Phone: [PHONE NUMBER]

**Data protection officer:** None has currently been appointed, as the requirements of Art. 37 GDPR and Section 38 German Federal Data Protection Act (BDSG) are not met (as a rule, at least 20 persons permanently engaged in automated processing of personal data). <!-- *(⚖️ REVIEW: reassess as the marketplace grows.)* -->

## 2. Overview

Emporobot is a worldwide online marketplace for new and used robots. We process personal data only where necessary to provide the website and marketplace, to comply with legal obligations, or with your consent.

- We use **no** analytics, tracking or advertising cookies.
- We embed **no** third-party fonts or scripts such as Google Fonts or Google reCAPTCHA.
- If partner offers are displayed in the future, clicks on them may also be processed via our own redirect, without cookies and without partner pixels; no partner offers are currently displayed (see Section 12).
- Our database, login and image storage are located in a data centre in **Frankfurt am Main, Germany**<!-- (Phase B) -->.

## 3. Legal bases

- **Art. 6(1)(a) GDPR** – consent (e.g. waitlist) <!-- any future partner pixels -->
- **Art. 6(1)(b) GDPR** – contract or pre-contractual steps (e.g. user account, social login, marketplace features)
- **Art. 6(1)(c) GDPR** – legal obligation (e.g. Digital Services Act, tax and commercial law)
- **Art. 6(1)(f) GDPR** – legitimate interests (e.g. secure operation, spam and abuse prevention) <!-- settlement of partner commissions -->
- **Section 25(1) German TDDDG** – consent for non-essential access to your device
- **Section 25(2) no. 2 TDDDG** – storing information on your device where strictly necessary

## 4. Hosting and infrastructure

### 4.1 Preview on GitHub Pages

The preview website is served via GitHub Pages, provided by GitHub, Inc., 88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, USA.

When a GitHub Pages site is visited, **GitHub logs and stores the visitor's IP address for security purposes**, regardless of whether you are signed in to GitHub. GitHub also processes technically necessary connection data (date and time, page requested, browser information) to deliver the page. GitHub's documentation does not state how long these logs are kept; retention is determined by GitHub. We do not receive these logs.

- Legal basis: Art. 6(1)(f) GDPR (legitimate interest in reliable, free provision of the preview).
- Third-country transfer: GitHub may process this data in the USA. GitHub, Inc. is certified (via Microsoft) under the EU-U.S. Data Privacy Framework (Commission adequacy decision of 10 July 2023, Art. 45 GDPR). <!-- *(⚖️ REVIEW: confirm certification status on dataprivacyframework.gov before publication.)* -->
- Cookies: GitHub sets no cookies when the preview is accessed (checked on 30 Nov 2026 without a GitHub login). The preview loads no third-party content. Our preview itself sets no cookies; for local storage of the display setting see Section 6.
- GitHub privacy statement: https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement
<!-- *(⚖️ REVIEW: whether a data processing agreement with GitHub covers Pages visitor data for a free public repository, or whether GitHub should be presented as an independent controller.)* -->

The preview contains no user accounts and no database. The offers are sample data. The preview's waitlist form, enquiry form and listing wizard neither store nor send anything; your input stays in your browser and is lost when you leave the page.

### 4.2 Database, login and file storage: Supabase (Frankfurt)

For our database (PostgreSQL), login (Supabase Auth) and file storage (Supabase Storage) we use Supabase. Contracting party and processor is **Supabase Pte. Ltd.**, 65 Chulia Street #38-02/03, OCBC Centre, Singapore 049513 (privacy contact: privacy@supabase.io).

- **Location:** Our project is located in the **Frankfurt am Main, Germany** region (Amazon Web Services, `eu-central-1`). The database, login data, stored files and backups are kept there; backups are overwritten after at most 7 days.
- **Data processing agreement:** The data processing agreement under Art. 28 GDPR (Data Processing Addendum) forms part of Supabase's terms of service.
- **Access from outside the EU:** Supabase does not guarantee that data never leaves the region. In particular, support (including by Supabase, Inc., USA, on a case-by-case basis) and sub-processors such as Amazon Web Services, Inc. and Cloudflare, Inc. (USA) may process data. When stored files (e.g. listing images) are delivered, a worldwide Cloudflare content delivery network may cache copies.
- **Transfer mechanism:** For Singapore and the USA, Supabase has agreed the **EU Standard Contractual Clauses** with us (Implementing Decision (EU) 2021/914, Art. 46(2)(c) GDPR); they are deemed signed on acceptance of Supabase's terms. There is no EU adequacy decision for Singapore. We are not aware of any certification of Supabase under the EU-U.S. Data Privacy Framework. <!-- *(⚖️ REVIEW: Supabase DPF status unconfirmed; review Supabase's transfer impact assessment and whether SCCs suffice for Singapore and the USA.)* -->
- Sub-processor list: https://supabase.com/legal/customer-resources/subprocessor-list
- Supabase privacy policy: https://supabase.com/privacy

### 4.3 Server for the web application

<!-- [Phase B, placeholder] -->
<!-- [NOT YET DECIDED – insert once the host for the server parts of the web application has been chosen.] -->

The web application (page delivery, login callback, image upload, redirects to partner offers in the future) runs at [APP HOST with address and server location]. Data processing under Art. 28 GDPR. Server log files are created: IP address, date and time, requested URL, HTTP status code, amount of data transferred, referrer, browser and operating system.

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

We only store information on your device or read it from there where strictly necessary for a service you have explicitly requested (Section 25(2) no. 2 TDDDG). No consent is required for this. We do not use analytics, marketing or tracking cookies, so we do not show a consent banner.

**Local storage (preview and marketplace):**

| Name | Type | Purpose | Retention |
| --- | --- | --- | --- |
| `emporobot-theme` | Your browser's local storage (localStorage), not a cookie | Remembers the display mode you chose (light, dark or system). Created **only when you actively change the display mode**. Contains only the value "light", "dark" or "system", no identifier. The value is not transmitted to us or third parties. | Until you change the setting or clear site data in your browser |

The language is part of the address (`/de`, `/en`); we set no cookie for it. <!-- *(⚖️ REVIEW: classification of the theme storage as "strictly necessary" for the service requested by the user under Section 25(2) no. 2 TDDDG.)* -->

**Additionally for the marketplace with user account:** <!-- [Phase B] -->

| Name | Purpose | Retention |
| --- | --- | --- |
| `sb-[PROJECT-REF]-auth-token` (split into `.0`, `.1` … for large values) | Keeps you signed in after login (Supabase Auth access and refresh token) | **7 days**, after which you must sign in again; deleted on logout |
| `sb-[PROJECT-REF]-auth-token-code-verifier` (and variants with `-flow-…`) | Security value for signing in with Google or Apple or via email link (PKCE) | Only during the sign-in process, then deleted; at most 7 days |

Language and display currency are stored in your user profile or in the address, not in cookies. Should we use services requiring consent in future (e.g. partner pixels, Section 12), we will obtain your consent beforehand and update this policy. <!-- *(⚖️ REVIEW: check the actual cookie list against the built app before go-live.)* -->

## 6a. Search and filters

Search terms and filters (e.g. category, condition, maker, price, payload, shipping, sorting, page) are kept **in the address of the search page** (e.g. `/en/suche?q=gripper&zustand=gut`). The search runs entirely in your browser over the sample offers delivered with the page. We do not store or analyse your searches and use neither cookies nor local storage for them. When you switch language, search term and filters stay in the address.

If you open a search address directly, reload it, bookmark it or share it, it is part of the request to the server and may appear in its logs (for the preview at GitHub, Section 4.1; later at the app host, Section 4.3). Please therefore do not enter personal data in the search field. Legal basis: Art. 6(1)(f) GDPR (user-friendly, shareable search).

## 7. Waitlist

You can join the waitlist to be notified when Emporobot launches. **The waitlist only stores data once our Supabase database is in operation.** Until then nothing is stored or sent. We do not use an external newsletter service.

**Data processed:** email address (required); your role (buyer, seller or both; optional); language; time of sign-up and confirmation; IP address as proof of consent.

**Purpose:** notifying you of the launch and sending a small amount of information about Emporobot tailored to your role.

**Legal basis:** your consent, Art. 6(1)(a) GDPR, Section 7(2) no. 2 German Unfair Competition Act (UWG); proof of consent: Art. 6(1)(c) in conjunction with Art. 7(1) GDPR.

**Double opt-in:** After signing up you receive an email with a confirmation link. Your address is only added to the waitlist after confirmation. Unconfirmed entries are deleted after **30 days**.

**Sending:** We send the confirmation email via our own SMTP email service [SMTP PROVIDER], acting on our behalf (Art. 28 GDPR). <!-- with address and server location --> <!-- *(⚖️ REVIEW: add a third-country mechanism if the provider is outside the EU.)* -->

**Withdrawal:** You may withdraw your consent at any time with effect for the future, e.g. via the unsubscribe link in every email or by emailing [PRIVACY EMAIL]. The lawfulness of processing before withdrawal remains unaffected.

**Retention:** until withdrawal or until **12 months** after the marketplace launches if you do not create an account. Proof of consent (email, timestamps, IP address, language, role) is kept for **three years** after processing ends (Art. 5(2), Art. 7(1) GDPR; standard limitation period).

**Location:** Supabase, Frankfurt (Section 4.2).

## 8. Spam and abuse protection

We protect forms (waitlist, registration, contact, reports) as follows:

- **Honeypot:** a field invisible to humans that automated programs fill in. We discard such entries. No additional data is collected.
- **Rate limiting:** Our server counts requests per IP address within a short time window and temporarily blocks excessive requests. The IP address is processed only transiently and discarded after 24 hours at the latest. No cookies are set.
<!-- [OPTIONAL, only if enabled] Friendly Captcha: In case of increased abuse we use Friendly Captcha by Friendly Captcha GmbH, Am Anger 3–5, 82237 Wörthsee, Germany. Your browser solves a computational puzzle; your IP address (for abuse detection) and technical browser data are transmitted to the provider. According to the provider, Friendly Captcha uses no cookies and no tracking. We use the EU (Germany) server location. Data processing under Art. 28 GDPR. Privacy information: https://friendlycaptcha.com/privacy/gdpr/ -->
- We do **not** use Google reCAPTCHA.

Legal basis: Art. 6(1)(f) GDPR (legitimate interest in preventing spam, abuse and attacks).

## 9. Contacting us

If you contact us by email or contact form, we process your details (name, email address, message content) to handle your enquiry. Legal basis: Art. 6(1)(b) GDPR where the enquiry relates to a contract, otherwise Art. 6(1)(f) GDPR. We delete the data once the enquiry is resolved unless statutory retention obligations apply. Emails are processed by [EMAIL PROVIDER FOR MAILBOXES].

## 10. User account and login

A user account is required to post listings and send messages. We process: email address, password (stored only as a secure hash; not applicable with social login), display name, role (buyer/seller/both), account type (private/business), country and city, language, preferred display currency, time zone, unit system, sign-in method, date of registration and last login.

Login runs on **Supabase Auth** (Section 4.2). Emails for address confirmation and password reset are sent via the same SMTP service as the waitlist ([SMTP PROVIDER]). <!-- with address and server location --> A session remains valid for **7 days**.

- Legal basis: Art. 6(1)(b) GDPR.
- Retention: until account deletion; thereafter deletion within **30 days** unless statutory retention obligations (e.g. Section 147 German Fiscal Code, Section 257 German Commercial Code) or DSA obligations (Section 13) apply.

## 11. Sign in with Google or Apple (social login)

Instead of email and password you can register and sign in with your Google or Apple account. This is optional.

**Providers:**
- Google: Google Ireland Limited, Gordon House, Barrow Street, Dublin 4, Ireland (for users in the EEA and Switzerland); privacy policy: https://policies.google.com/privacy
- Apple: Apple Distribution International Limited, Hollyhill Industrial Estate, Hollyhill, Cork, Ireland; privacy policy: https://www.apple.com/legal/privacy/

**Process and data flows:**
1. When you click "Sign in with Google" or "Sign in with Apple", we set a short-lived security cookie (PKCE, Section 6) and redirect you to the provider's sign-in page.
2. There you sign in with the provider and confirm which data is shared with Emporobot. The provider learns that you want to sign in to Emporobot and processes your data as an independent controller under its own terms.
3. The provider redirects you back to Supabase Auth (Frankfurt) with a single-use code. Supabase exchanges the code for your sign-in data and creates your account or signs you in.
4. **We receive:** a unique identifier of your provider account, your email address and – if you share it – your name; for Google possibly the address of your profile picture. With Apple you can hide your email address; we then receive an anonymous Apple relay address. Apple only shares your name on first sign-in.
5. We receive **no** password of your Google or Apple account and no access to other data there. We do not send the providers any data about your activities on Emporobot.

- Legal basis: Art. 6(1)(b) GDPR (providing the sign-in method you chose for your user account).
- Retention: as for the user account (Section 10). You can remove the connection in your Google or Apple account at any time; you can then still sign in with email and password after setting a password.
- Third-country transfer by the providers: Google LLC and Apple Inc. (USA) may process data in the USA; both are certified under the EU-U.S. Data Privacy Framework. <!-- *(⚖️ REVIEW: confirm certifications; assess possible joint controllership under Art. 26 GDPR for the redirect to the provider.)* -->

## 12. Partner and merchant offers

<!-- [Later] -->

Partner and merchant offers do not exist yet. This section applies from their introduction.

In addition to our users' listings, we will show offers from partner shops (affiliate programmes) and from merchants who provide their offers as a data feed. These offers are labelled **"Advertisement"** ("Werbung"/"Anzeige"). The purchase takes place exclusively on the website of the respective shop or merchant.

**Click counting via our own redirect:** When you click such an offer, the link first passes through a redirect address on our own server and from there to the shop. We store: offer, partner or merchant, time, the page you came from. We do **not** store your IP address. We set **no cookies** and read no information from your device. We pass only a non-personal click or campaign identifier to the shop so that any commission can be attributed to us.

- Purpose: settlement of commissions, detection of click fraud, statistics on use of offers.
- Legal basis: Art. 6(1)(f) GDPR (legitimate interest in financing the platform and in correct settlement). Section 25 TDDDG does not apply because nothing is stored on or read from your device. <!-- *(⚖️ REVIEW)* -->
- Retention: 13 months; thereafter only aggregated figures without personal reference.

**After the redirect:** The privacy policies of the shop or merchant and, where applicable, of the affiliate network apply on their websites. These providers may set their own cookies there to attribute your purchase to our redirect; they are responsible for this themselves. Partners: <!-- [LIST OF AFFILIATE NETWORKS / PARTNER SHOPS with address] -->

**No partner pixels without consent:** We do **not** embed tracking pixels or scripts of partners or networks on Emporobot. Should we wish to do so in future, this will only happen with your prior consent (Art. 6(1)(a) GDPR, Section 25(1) TDDDG), which you may withdraw at any time.

**Merchant feeds:** For merchants supplying offers by feed, we process company data and contact persons' details as well as offer data to perform the contract (Art. 6(1)(b) GDPR) and to comply with Digital Services Act obligations (Art. 6(1)(c) GDPR, Section 13).

## 13. Digital Services Act obligations and verification of business sellers

**Traceability of traders (Art. 30 DSA):** From traders selling to consumers in the EU via Emporobot we collect name, address, telephone number, email address, a copy of an identity document or other proof of identity, payment account details, trade register and number where applicable, and a self-certification committing to offer only products that comply with EU law. We make reasonable efforts to verify this information, including via freely accessible official databases. Legal basis: Art. 6(1)(c) GDPR in conjunction with Art. 30 DSA; where we do this voluntarily as a small enterprise (Art. 29 DSA), Art. 6(1)(f) GDPR. Retention: for the duration of the contractual relationship and six months thereafter (Art. 30(5) DSA); identity document copies only as long as needed for verification.

**Notices and moderation (Art. 16–18 DSA):** If you report content, we process your details (name and email if provided, explanation, content concerned). We inform the affected person of our decision and its reasons (Art. 17 DSA) without disclosing your name, except for reported intellectual property infringements where necessary. Where we suspect criminal offences involving a threat to life or safety, we are obliged to inform law enforcement (Art. 18 DSA). Legal basis: Art. 6(1)(c) GDPR, additionally (f).

**Authority requests:** We disclose data on orders of authorities or courts where legally required (Art. 6(1)(c) GDPR, Art. 9 and 10 DSA).

<!-- **Tax reporting:** [⚖️ REVIEW: whether Emporobot must report seller data to the German Federal Central Tax Office under the Platform Tax Transparency Act (PStTG, DAC7).] -->

## 14. Listings, messages and intermediation

**Listings:** The content of your listings (title, description, photos, condition grade and self-declaration such as operating hours, year of manufacture, firmware, defects, battery condition, price and currency, location at city level, shipping options), your display name and – for business sellers – the mandatory trader identification details are **publicly visible worldwide**. We do not display your exact address unless you are a business seller legally required to provide it.

**Photos without location data:** We re-process uploaded photos on our server before storing them. In doing so we remove **all metadata (EXIF), in particular GPS coordinates**, camera data and capture time, and check the result. Only the cleaned image is stored in Supabase Storage (Frankfurt). We still recommend not showing people, licence plates or addresses.

**Messages:** We store messages between buyers and sellers to enable communication. We do not read messages without cause and currently use no automated content filters. We only access messages if a message is reported, there is a specific suspicion of fraud or illegal content, or we are legally required to do so.

**Intermediated deals:** We store a deal status (e.g. requested, agreed, marked as completed, cancelled). In the current phase buyers and sellers handle payment themselves; we receive no payment data.

**Disclosure to the other party:** When you initiate a purchase, buyer and seller see the details you share in the chat or deal.

**Exchange rates:** Converted prices are displayed using European Central Bank rates retrieved by our server. No personal data is transmitted.

- Legal basis: Art. 6(1)(b) GDPR; for security and abuse checks Art. 6(1)(f) GDPR.
- Retention: listings until you delete them or **12 months** after expiry or sale; messages until account deletion or **24 months** after the last exchange.

## 15. Partner inspection

<!-- [Later, optional] -->

Partner inspection is currently **not available**. Whether and when it will be introduced has not been decided. Until then we transmit no data to inspectors. The following description applies only from its introduction:

If you as a seller commission an inspection by a partner inspector, we transmit the necessary details (name, contact details, listing, location of the device) to the inspector you selected: [PARTNER INSPECTOR with address]. The inspector is an independent controller. The inspection report is published with your listing if you wish. Legal basis: Art. 6(1)(b) GDPR.

## 16. Payments via a payment service provider

<!-- [Later, placeholder] -->
<!-- [Insert only once the payment phase is activated.] -->

Emporobot currently processes **no payments**; buyers and sellers agree payment directly with each other (Section 14). Whether and when a payment function will be introduced has not been decided. The following description applies only from its introduction:

Payments via Emporobot are processed by [Stripe Payments Europe, Limited, 1 Grand Canal Street Lower, Grand Canal Dock, Dublin, D02 H210, Ireland ("Stripe")]. Emporobot does not receive payments itself. Stripe processes payment data and, for sellers, identification data for anti-money-laundering obligations (KYC) as an independent controller. We only receive payment status, amounts and references. Stripe may process data in the USA. Privacy policy: https://stripe.com/privacy. Legal basis: Art. 6(1)(b) and (c) GDPR. Accounting records are retained for up to 8 or 10 years. <!-- *(⚖️ REVIEW: allocation of roles between Stripe and Emporobot under Connect.)* -->

## 17. Recipients and third-country transfers

Recipients of your data are only the service providers named (processors), other users as described, and authorities where legally required. We do not sell personal data.

Transfers outside the EEA take place only on the basis of an adequacy decision (e.g. EU-U.S. Data Privacy Framework for certified companies) or appropriate safeguards (EU Standard Contractual Clauses, Art. 46 GDPR). This concerns in particular: GitHub (USA<!--, Phase A -->), Supabase Pte. Ltd. (Singapore) with its sub-processors in the USA (SCCs, Section 4.2), and Google and Apple for social login.

As Emporobot is a worldwide marketplace, public listings are accessible worldwide and messages may go to users in third countries; this happens at your request for the performance of a contract (Art. 49(1)(b) GDPR). <!-- *(⚖️ REVIEW.)* -->

## 18. Retention overview

| Data | Retention |
| --- | --- |
| Unconfirmed waitlist entries | 30 days |
| Confirmed waitlist | until withdrawal or 12 months after marketplace launch |
| Waitlist proof of consent | 3 years after processing ends |
| Rate limiting (IP counter) | 24 hours |
| Web application server logs | 14 days |
| GitHub Pages logs | determined by GitHub |
| Search terms and filters | not stored (only in the address) |
| Display mode (`emporobot-theme`) | in your browser until you change or delete it |
| Supabase backups | at most 7 days |
| User account after deletion | 30 days, subject to statutory or DSA obligations |
| Business seller details (Art. 30 DSA) | contract duration plus 6 months |
| Listings | until deletion or 12 months after expiry or sale |
| Messages | until account deletion or 24 months after last exchange |
| Click data for partner/merchant offers in the future | 13 months, then aggregated figures only |
| Accounting records (payment/commission phase only) | 6 years (Section 257 HGB) or 8/10 years (Section 147 AO) |

Thereafter we delete the data, or restrict processing where statutory retention obligations apply.

## 19. Your rights

You have the right to access (Art. 15 GDPR), rectification (Art. 16), erasure (Art. 17), restriction of processing (Art. 18), data portability (Art. 20), and to withdraw consent with effect for the future (Art. 7(3)).

**Right to object (Art. 21 GDPR):** Where we process data on the basis of legitimate interests (Art. 6(1)(f) GDPR), you may object at any time on grounds relating to your particular situation. We will then stop processing unless we can demonstrate compelling legitimate grounds or the processing serves the establishment, exercise or defence of legal claims.

Contact: [PRIVACY EMAIL].

**Right to lodge a complaint (Art. 77 GDPR):** You may complain to a supervisory authority, in particular in the Member State of your residence, workplace or the alleged infringement. Our competent authority is: Landesbeauftragte für Datenschutz und Informationsfreiheit Nordrhein-Westfalen (LDI NRW), Kavalleriestraße 2–4, 40213 Düsseldorf, Germany, https://www.ldi.nrw.de

## 20. Obligation to provide data, minimum age

Providing data is necessary to use the account and marketplace; without it you cannot use these functions. Joining the waitlist and using social login are voluntary. Use of the marketplace is permitted only from the age of 18.

## 21. No automated decision-making

We do not make decisions based solely on automated processing, including profiling, within the meaning of Art. 22 GDPR that produce legal effects concerning you or similarly significantly affect you. The order of search results (ranking) is explained in the Terms of Use, Section 14.

## 22. Data security

We use TLS encryption (HTTPS), store passwords only as hashes, protect the database with row-level access rules, separate test and production data, remove metadata from photos and have backups created in encrypted form (Art. 32 GDPR).

## 23. Users outside the EU

Emporobot is accessible worldwide. We apply the principles and rights under the GDPR described in this policy **equally to all users**, regardless of where they live. Your data is stored in the EU (Frankfurt am Main); for transfers see Section 17.

- **Switzerland:** The Swiss Federal Act on Data Protection (FADP) also applies. You may also complain to the Federal Data Protection and Information Commissioner (FDPIC), https://www.edoeb.admin.ch.
- **United Kingdom:** The UK GDPR also applies. You may also complain to the Information Commissioner's Office (ICO), https://ico.org.uk.
- **Other countries (e.g. US states such as California):** We do not sell personal data or share it for cross-context behavioural advertising. You can exercise your rights of access, correction and deletion via [PRIVACY EMAIL].

<!-- *(⚖️ REVIEW: whether a representative under Art. 27 UK GDPR or Art. 14 FADP is needed once users in the UK or Switzerland are specifically targeted; whether further mandatory information applies for individual target markets (e.g. CCPA/CPRA, LGPD).)* -->

## 24. Changes

We will update this privacy policy when our service or the law changes, in particular when moving from the preview to the marketplace, when introducing partner and merchant offers in the future, and when introducing the payment function. The version published here applies.
