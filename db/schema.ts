import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  bigint,
  boolean,
  char,
  check,
  date,
  foreignKey,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

/**
 * Marktplatz-Schema (P1). Liegt außerhalb von `src/`, damit der statische
 * Next-Export es nicht einbindet. Drizzle beschreibt die Tabellen; Policies
 * und Grants stehen als SQL in `supabase/migrations/`. Der Beispielkatalog
 * (P2) liegt in `db/seed/` und erzeugt `supabase/seed.sql`.
 */

export const sellerType = pgEnum("seller_type", ["privat", "haendler"]);
export const userRole = pgEnum("user_role", ["user", "admin"]);
export const offerType = pgEnum("offer_type", ["new", "used"]);
export const listingStatus = pgEnum("listing_status", [
  "draft",
  "published",
  "hidden",
  "sold",
  "expired",
  "paused",
  "pending_review",
]);
export const inspectionStatus = pgEnum("inspection_status", ["none", "coming_soon"]);
export const paymentMode = pgEnum("payment_mode", ["off_platform"]);
export const conditionCode = pgEnum("condition_code", [
  "new",
  "like_new",
  "good_used",
  "used_visible_wear",
  "for_parts",
]);
export const purchaseRequestStatus = pgEnum("purchase_request_status", [
  "pending",
  "accepted",
  "declined",
  "withdrawn",
  "open",
  "replied",
  "closed",
]);

function timestamps() {
  return {
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  };
}

function isoCurrency(column: AnyPgColumn) {
  return sql`${column} ~ '^[A-Z]{3}$'`;
}

// id verweist in der SQL-Migration auf auth.users. Die Tabelle auth.users
// legt Supabase an; Drizzle würde sie sonst neu erzeugen.
export const profiles = pgTable(
  "profiles",
  {
    id: uuid("id").primaryKey(),
    displayName: text("display_name").notNull(),
    sellerType: sellerType("seller_type").notNull(),
    companyName: text("company_name"),
    vatId: text("vat_id"),
    legalForm: text("legal_form"),
    street: text("street"),
    postalCode: text("postal_code"),
    traderEmail: text("trader_email"),
    phone: text("phone"),
    registerName: text("register_name"),
    registerNumber: text("register_number"),
    offersLawfulGoods: boolean("offers_lawful_goods").notNull().default(false),
    country: text("country").notNull(),
    city: text("city"),
    locale: text("locale").notNull(),
    displayCurrency: char("display_currency", { length: 3 }).notNull(),
    ageConfirmedAt: timestamp("age_confirmed_at", { withTimezone: true }),
    termsAcceptedAt: timestamp("terms_accepted_at", { withTimezone: true }),
    termsVersion: text("terms_version"),
    role: userRole("role").notNull().default("user"),
    ...timestamps(),
  },
  (table) => [
    check("profiles_display_currency_iso", isoCurrency(table.displayCurrency)),
    check("profiles_city_length", sql`${table.city} is null or char_length(btrim(${table.city})) between 1 and 80`),
  ],
).enableRLS();

export const categories = pgTable(
  "categories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull().unique(),
    nameDe: text("name_de").notNull(),
    nameEn: text("name_en").notNull(),
    parentId: uuid("parent_id"),
    ...timestamps(),
  },
  (table) => [
    foreignKey({
      columns: [table.parentId],
      foreignColumns: [table.id],
      name: "categories_parent_id_fkey",
    }).onDelete("set null"),
    index("categories_parent_id_idx").on(table.parentId),
  ],
).enableRLS();

export const conditionLevels = pgTable(
  "condition_levels",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    code: conditionCode("code").notNull().unique(),
    labelDe: text("label_de").notNull(),
    labelEn: text("label_en").notNull(),
    criteriaDe: text("criteria_de").notNull(),
    criteriaEn: text("criteria_en").notNull(),
    sortOrder: integer("sort_order").notNull(),
    ...timestamps(),
  },
  (table) => [unique("condition_levels_sort_order_unique").on(table.sortOrder)],
).enableRLS();

export const listings = pgTable(
  "listings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    sellerId: uuid("seller_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "restrict" }),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "restrict" }),
    conditionCode: conditionCode("condition_code")
      .notNull()
      .references(() => conditionLevels.code, { onDelete: "restrict" }),
    title: text("title").notNull(),
    description: text("description").notNull(),
    offerType: offerType("offer_type").notNull(),
    priceAmountMinor: bigint("price_amount_minor", { mode: "number" }).notNull(),
    priceCurrency: char("price_currency", { length: 3 }).notNull(),
    priceOnRequest: boolean("price_on_request").notNull().default(false),
    negotiable: boolean("negotiable").notNull().default(false),
    locationCountry: text("location_country").notNull(),
    locationCity: text("location_city").notNull(),
    postalCode: text("postal_code"),
    shippingOptions: jsonb("shipping_options").notNull().default(sql`'[]'::jsonb`),
    manufacturer: text("manufacturer"),
    model: text("model"),
    year: integer("year"),
    operatingHours: integer("operating_hours"),
    isNew: boolean("is_new").notNull().default(false),
    vatMode: text("vat_mode").notNull().default("private_no_vat"),
    viewingAvailable: boolean("viewing_available").notNull().default(false),
    payload: text("payload"),
    reachRuntime: text("reach_runtime"),
    controllerAccessories: text("controller_accessories"),
    maintenanceProof: text("maintenance_proof"),
    defectsDisclosure: text("defects_disclosure"),
    customsNote: text("customs_note"),
    status: listingStatus("status").notNull().default("draft"),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    knownDefects: text("known_defects"),
    selfDisclosureConfirmed: boolean("self_disclosure_confirmed").notNull().default(false),
    removedAt: timestamp("removed_at", { withTimezone: true }),
    inspectionStatus: inspectionStatus("inspection_status").notNull().default("none"),
    feeBps: integer("fee_bps").notNull().default(0),
    paymentMode: paymentMode("payment_mode").notNull().default("off_platform"),
    ...timestamps(),
  },
  (table) => [
    check("listings_price_nonnegative", sql`${table.priceAmountMinor} >= 0`),
    check("listings_price_currency_iso", isoCurrency(table.priceCurrency)),
    check("listings_fee_bps_zero", sql`${table.feeBps} = 0`),
    check("listings_vat_mode_known", sql`${table.vatMode} in ('private_no_vat', 'margin_scheme', 'plus_vat')`),
    check("listings_year_range", sql`${table.year} is null or ${table.year} between 1950 and 2100`),
    check("listings_operating_hours_nonnegative", sql`${table.operatingHours} is null or ${table.operatingHours} >= 0`),
    index("listings_seller_id_idx").on(table.sellerId),
    index("listings_category_id_idx").on(table.categoryId),
    index("listings_status_idx").on(table.status),
    index("listings_status_created_at_idx").on(table.status, table.createdAt),
  ],
).enableRLS();

export const listingMedia = pgTable(
  "listing_media",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    listingId: uuid("listing_id")
      .notNull()
      .references(() => listings.id, { onDelete: "cascade" }),
    storagePath: text("storage_path").notNull(),
    width: integer("width"),
    height: integer("height"),
    exifStripped: boolean("exif_stripped").notNull().default(false),
    sort: integer("sort").notNull().default(0),
    ...timestamps(),
  },
  (table) => [
    check("listing_media_width_positive", sql`${table.width} is null or ${table.width} > 0`),
    check("listing_media_height_positive", sql`${table.height} is null or ${table.height} > 0`),
    index("listing_media_listing_id_idx").on(table.listingId),
  ],
).enableRLS();

export const listingImages = pgTable(
  "listing_images",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    listingId: uuid("listing_id")
      .notNull()
      .references(() => listings.id, { onDelete: "cascade" }),
    storagePath: text("storage_path").notNull(),
    fileName: text("file_name").notNull().default(""),
    position: integer("position").notNull().default(0),
    isCover: boolean("is_cover").notNull().default(false),
    ...timestamps(),
  },
  (table) => [
    check("listing_images_position_nonnegative", sql`${table.position} >= 0`),
    check("listing_images_storage_path_not_empty", sql`char_length(btrim(${table.storagePath})) > 0`),
    index("listing_images_listing_id_idx").on(table.listingId),
  ],
).enableRLS();

export const purchaseRequests = pgTable(
  "purchase_requests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    listingId: uuid("listing_id")
      .notNull()
      .references(() => listings.id, { onDelete: "restrict" }),
    buyerId: uuid("buyer_id").references(() => profiles.id, { onDelete: "set null" }),
    buyerName: text("buyer_name").notNull(),
    buyerEmail: text("buyer_email").notNull(),
    deliveryCountry: text("delivery_country").notNull().default(""),
    offerAmountMinor: bigint("offer_amount_minor", { mode: "number" }),
    offerCurrency: char("offer_currency", { length: 3 }),
    message: text("message"),
    mediatorAck: boolean("mediator_ack").notNull().default(false),
    status: purchaseRequestStatus("status").notNull().default("open"),
    notifiedAt: timestamp("notified_at", { withTimezone: true }),
    ...timestamps(),
  },
  (table) => [
    check(
      "purchase_requests_offer_currency_iso",
      sql`${table.offerCurrency} is null or ${table.offerCurrency} ~ '^[A-Z]{3}$'`,
    ),
    check(
      "purchase_requests_offer_pair",
      sql`(${table.offerAmountMinor} is null and ${table.offerCurrency} is null) or (${table.offerAmountMinor} is not null and ${table.offerCurrency} is not null)`,
    ),
    check(
      "purchase_requests_offer_nonnegative",
      sql`${table.offerAmountMinor} is null or ${table.offerAmountMinor} >= 0`,
    ),
    check("purchase_requests_buyer_name_length", sql`char_length(btrim(${table.buyerName})) between 1 and 200`),
    check(
      "purchase_requests_buyer_email_shape",
      sql`${table.buyerEmail} = lower(${table.buyerEmail}) and char_length(${table.buyerEmail}) between 3 and 254 and ${table.buyerEmail} ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'`,
    ),
    check(
      "purchase_requests_message_length",
      sql`${table.message} is null or char_length(btrim(${table.message})) between 1 and 4000`,
    ),
    index("purchase_requests_listing_id_idx").on(table.listingId),
    index("purchase_requests_buyer_id_idx").on(table.buyerId),
    index("purchase_requests_buyer_created_idx").on(table.buyerId, table.createdAt),
  ],
).enableRLS();

// Double-Opt-in. Policies, der Entzug des Client-INSERT und
// purge_waitlist_unconfirmed() stehen in der SQL-Migration.
// Gespeichert wird der SHA-256 des Tokens, nie der Klartext.
export const waitlist = pgTable(
  "waitlist",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull(),
    locale: text("locale").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    status: text("status").notNull().default("pending"),
    consentVersion: text("consent_version"),
    consentTextSha256: text("consent_text_sha256"),
    consentAt: timestamp("consent_at", { withTimezone: true }),
    confirmTokenHash: text("confirm_token_hash"),
    confirmTokenExpiresAt: timestamp("confirm_token_expires_at", { withTimezone: true }),
    confirmSentAt: timestamp("confirm_sent_at", { withTimezone: true }),
    confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
    unsubscribeTokenHash: text("unsubscribe_token_hash"),
    unsubscribedAt: timestamp("unsubscribed_at", { withTimezone: true }),
    source: text("source"),
  },
  (table) => [
    unique("waitlist_email_unique").on(table.email),
    check(
      "waitlist_email_shape",
      sql`${table.email} = lower(${table.email}) and char_length(${table.email}) between 3 and 254 and ${table.email} ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'`,
    ),
    check("waitlist_locale_known", sql`${table.locale} in ('de', 'en')`),
    check("waitlist_status_known", sql`${table.status} in ('pending', 'confirmed', 'unsubscribed')`),
    check(
      "waitlist_confirm_token_hash_hex",
      sql`${table.confirmTokenHash} is null or ${table.confirmTokenHash} ~ '^[0-9a-f]{64}$'`,
    ),
    check(
      "waitlist_unsubscribe_token_hash_hex",
      sql`${table.unsubscribeTokenHash} is null or ${table.unsubscribeTokenHash} ~ '^[0-9a-f]{64}$'`,
    ),
    check(
      "waitlist_consent_text_sha256_hex",
      sql`${table.consentTextSha256} is null or ${table.consentTextSha256} ~ '^[0-9a-f]{64}$'`,
    ),
    index("waitlist_confirm_token_hash_idx").on(table.confirmTokenHash),
    index("waitlist_unsubscribe_token_hash_idx").on(table.unsubscribeTokenHash),
    index("waitlist_status_idx").on(table.status),
  ],
).enableRLS();

// Rollenkatalog und Zuordnung. Policies, Grants und is_admin() stehen in der
// SQL-Migration. user_id verweist dort auf auth.users; Drizzle legt auth nicht an.
export const appRoles = pgTable(
  "app_roles",
  {
    role: text("role").primaryKey(),
    description: text("description").notNull(),
  },
  (table) => [
    check(
      "app_roles_known",
      sql`${table.role} in ('owner', 'admin', 'moderator', 'support', 'analyst', 'merchant_ops')`,
    ),
  ],
).enableRLS();

export const userRoles = pgTable(
  "user_roles",
  {
    userId: uuid("user_id").notNull(),
    role: text("role")
      .notNull()
      .references(() => appRoles.role, { onDelete: "restrict", onUpdate: "cascade" }),
    grantedBy: uuid("granted_by"),
    grantedAt: timestamp("granted_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.role] })],
).enableRLS();

// Append-only außer dem Fremdschlüssel: verschwindet auth.users, wird actor_id
// leer. actor_id verweist in der SQL-Migration auf auth.users.
// Clients schreiben nicht. record_admin_audit() und purge_admin_audit_log()
// laufen als Tabellenbesitzer.
export const adminAuditLog = pgTable(
  "admin_audit_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
    actorId: uuid("actor_id"),
    actorAal: text("actor_aal").notNull(),
    action: text("action").notNull(),
    targetTable: text("target_table").notNull(),
    targetId: text("target_id"),
    before: jsonb("before"),
    after: jsonb("after"),
    reason: text("reason"),
  },
  (table) => [
    check("admin_audit_log_actor_aal_known", sql`${table.actorAal} in ('aal1', 'aal2', 'service')`),
    check("admin_audit_log_action_not_empty", sql`char_length(btrim(${table.action})) > 0`),
    check(
      "admin_audit_log_target_table_not_empty",
      sql`char_length(btrim(${table.targetTable})) > 0`,
    ),
    index("admin_audit_log_at_idx").on(table.at.desc()),
    index("admin_audit_log_actor_id_idx").on(table.actorId),
    index("admin_audit_log_target_table_idx").on(table.targetTable),
  ],
).enableRLS();

// Keine IP, keine E-Mail. Schreiben und Upsert nur die Service-Rolle.
// Löschen nur über purge_error_log(), Zeilen mit last_seen_at älter als 30 Tage.
export const errorLog = pgTable(
  "error_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
    source: text("source").notNull(),
    level: text("level").notNull(),
    code: text("code"),
    message: text("message").notNull(),
    path: text("path"),
    release: text("release"),
    fingerprint: text("fingerprint").notNull(),
    count: integer("count").notNull().default(1),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    resolvedBy: uuid("resolved_by"),
    resolvedNote: text("resolved_note"),
  },
  (table) => [
    check("error_log_source_known", sql`${table.source} in ('web', 'edge', 'db')`),
    check("error_log_level_known", sql`${table.level} in ('warn', 'error', 'fatal')`),
    check("error_log_message_length", sql`char_length(${table.message}) <= 500`),
    check("error_log_count_positive", sql`${table.count} >= 1`),
    check(
      "error_log_resolved_note_length",
      sql`${table.resolvedNote} is null or char_length(${table.resolvedNote}) <= 500`,
    ),
    index("error_log_last_seen_at_idx").on(table.lastSeenAt.desc()),
    index("error_log_fingerprint_idx").on(table.fingerprint),
    index("error_log_at_idx").on(table.at),
  ],
).enableRLS();

// Tages-Salt für den Besucher-Hash. Kein Client-Zugriff, auch nicht für Admins.
// rotate_analytics_salt() legt den Salt an und löscht ältere Tage.
export const analyticsSalt = pgTable(
  "analytics_salt",
  {
    day: date("day").primaryKey(),
    salt: text("salt").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [check("analytics_salt_not_empty", sql`char_length(btrim(${table.salt})) > 0`)],
).enableRLS();

// Rohereignisse, höchstens 48 Stunden. Keine IP, keine E-Mail.
// visitor_hash entsteht serverseitig aus Tages-Salt, IP und User-Agent.
// Kein Client-Zugriff. Schreiben über record_analytics_event().
export const analyticsEvents = pgTable(
  "analytics_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    day: date("day").notNull(),
    ts: timestamp("ts", { withTimezone: true }).notNull().defaultNow(),
    visitorHash: text("visitor_hash").notNull(),
    event: text("event").notNull(),
    path: text("path").notNull(),
    referrerHost: text("referrer_host"),
    utmSource: text("utm_source"),
    utmMedium: text("utm_medium"),
    utmCampaign: text("utm_campaign"),
    country: text("country"),
    device: text("device").notNull(),
    locale: text("locale"),
    searchTerm: text("search_term"),
  },
  (table) => [
    check(
      "analytics_events_event_known",
      sql`${table.event} in ('pageview', 'search', 'waitlist_view', 'waitlist_submit', 'waitlist_confirmed', 'listing_view', 'listing_create_start', 'listing_published')`,
    ),
    check(
      "analytics_events_visitor_hash_not_empty",
      sql`char_length(btrim(${table.visitorHash})) > 0`,
    ),
    check("analytics_events_path_not_empty", sql`char_length(btrim(${table.path})) > 0`),
    check(
      "analytics_events_country_iso2",
      sql`${table.country} is null or ${table.country} ~ '^[A-Z]{2}$'`,
    ),
    check(
      "analytics_events_device_known",
      sql`${table.device} in ('mobile', 'tablet', 'desktop', 'unknown')`,
    ),
    check(
      "analytics_events_search_term_length",
      sql`${table.searchTerm} is null or char_length(${table.searchTerm}) <= 50`,
    ),
    index("analytics_events_day_visitor_hash_idx").on(table.day, table.visitorHash),
    index("analytics_events_day_idx").on(table.day),
    index("analytics_events_ts_idx").on(table.ts),
  ],
).enableRLS();

// Tages-Summen, 24 Monate. Lesen nur is_admin() (aal2). Kein Schreiben für Clients.
// pageviews zählt event = pageview, bei dimension search_term event = search.
export const analyticsDaily = pgTable(
  "analytics_daily",
  {
    day: date("day").notNull(),
    dimension: text("dimension").notNull(),
    value: text("value").notNull(),
    pageviews: integer("pageviews").notNull().default(0),
    visitors: integer("visitors").notNull().default(0),
  },
  (table) => [
    primaryKey({ columns: [table.day, table.dimension, table.value] }),
    check(
      "analytics_daily_dimension_known",
      sql`${table.dimension} in ('total', 'path', 'referrer_host', 'utm_source', 'utm_medium', 'utm_campaign', 'country', 'device', 'locale', 'search_term')`,
    ),
    check("analytics_daily_pageviews_nonnegative", sql`${table.pageviews} >= 0`),
    check("analytics_daily_visitors_nonnegative", sql`${table.visitors} >= 0`),
  ],
).enableRLS();

// Tages-Funnels, 24 Monate. Lesen nur is_admin() (aal2). Kein Schreiben für Clients.
export const analyticsFunnelDaily = pgTable(
  "analytics_funnel_daily",
  {
    day: date("day").notNull(),
    funnel: text("funnel").notNull(),
    step: text("step").notNull(),
    visitors: integer("visitors").notNull().default(0),
  },
  (table) => [
    primaryKey({ columns: [table.day, table.funnel, table.step] }),
    check("analytics_funnel_daily_funnel_known", sql`${table.funnel} in ('waitlist', 'listing')`),
    check(
      "analytics_funnel_daily_step_known",
      sql`(${table.funnel} = 'waitlist' and ${table.step} in ('waitlist_view', 'waitlist_submit', 'waitlist_confirmed')) or (${table.funnel} = 'listing' and ${table.step} in ('listing_view', 'listing_create_start', 'listing_published'))`,
    ),
    check("analytics_funnel_daily_visitors_nonnegative", sql`${table.visitors} >= 0`),
  ],
).enableRLS();

export const fxRates = pgTable(
  "fx_rates",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    base: char("base", { length: 3 }).notNull(),
    quote: char("quote", { length: 3 }).notNull(),
    rate: numeric("rate", { precision: 20, scale: 10 }).notNull(),
    asOf: date("as_of").notNull(),
    source: text("source").notNull().default("ECB"),
    ...timestamps(),
  },
  (table) => [
    check("fx_rates_base_iso", isoCurrency(table.base)),
    check("fx_rates_quote_iso", isoCurrency(table.quote)),
    check("fx_rates_rate_positive", sql`${table.rate} > 0`),
    // 'ECB' ist die spätere Live-Quelle (P5). 'example' markiert feste Beispielkurse.
    check("fx_rates_source_known", sql`${table.source} in ('ECB', 'example')`),
    unique("fx_rates_base_quote_as_of_unique").on(table.base, table.quote, table.asOf),
  ],
).enableRLS();

// A8. Policies und Funktionen stehen in der SQL-Migration.
export const accountStates = pgTable(
  "account_states",
  {
    userId: uuid("user_id").primaryKey(),
    status: text("status").notNull().default("active"),
    merchantVerifiedAt: timestamp("merchant_verified_at", { withTimezone: true }),
    decisionReason: text("decision_reason"),
    legalBasis: text("legal_basis"),
    basedOnReport: boolean("based_on_report").notNull().default(false),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [check("account_states_status_known", sql`${table.status} in ('active', 'restricted', 'suspended')`)],
).enableRLS();

export const contentReports = pgTable(
  "content_reports",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    listingId: uuid("listing_id"),
    subject: text("subject").notNull(),
    statement: text("statement").notNull(),
    reporterName: text("reporter_name"),
    reporterEmail: text("reporter_email"),
    reporterUserId: uuid("reporter_user_id"),
    category: text("category"),
    contentRef: text("content_ref"),
    rateHash: text("rate_hash"),
    reporterLocale: text("reporter_locale"),
    ackSentAt: timestamp("ack_sent_at", { withTimezone: true }),
    legalBasis: text("legal_basis"),
    goodFaith: boolean("good_faith").notNull().default(false),
    urgent: boolean("urgent").notNull().default(false),
    status: text("status").notNull().default("open"),
    decision: text("decision"),
    decisionReason: text("decision_reason"),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
  },
  (table) => [
    check("content_reports_status_known", sql`${table.status} in ('open', 'review', 'closed')`),
    index("content_reports_status_idx").on(table.status, table.createdAt),
  ],
).enableRLS();

export const listingReviews = pgTable(
  "listing_reviews",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    listingId: uuid("listing_id").notNull(),
    reason: text("reason").notNull(),
    status: text("status").notNull().default("open"),
    openedAt: timestamp("opened_at", { withTimezone: true }).notNull().defaultNow(),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    decisionReason: text("decision_reason"),
    legalBasis: text("legal_basis"),
    measure: text("measure"),
    reportId: uuid("report_id"),
  },
  (table) => [
    check("listing_reviews_reason_known", sql`${table.reason} in ('merchant', 'new_customer', 'reported')`),
    check("listing_reviews_status_known", sql`${table.status} in ('open', 'approved', 'rejected')`),
    index("listing_reviews_status_idx").on(table.status, table.openedAt),
  ],
).enableRLS();

export const adminPendingActions = pgTable(
  "admin_pending_actions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    actorId: uuid("actor_id").notNull(),
    action: text("action").notNull(),
    targetTable: text("target_table").notNull(),
    targetId: text("target_id"),
    reason: text("reason").notNull(),
    requestedAt: timestamp("requested_at", { withTimezone: true }).notNull().defaultNow(),
    confirmAfter: timestamp("confirm_after", { withTimezone: true }).notNull(),
    status: text("status").notNull().default("pending"),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  },
  (table) => [
    check(
      "admin_pending_actions_action_known",
      sql`${table.action} in ('waitlist.export', 'profile.export', 'profile.delete')`,
    ),
    check(
      "admin_pending_actions_status_known",
      sql`${table.status} in ('pending', 'confirmed', 'withdrawn')`,
    ),
  ],
).enableRLS();
