CREATE TYPE "public"."condition_code" AS ENUM('new', 'like_new', 'good_used', 'used_visible_wear', 'for_parts');--> statement-breakpoint
CREATE TYPE "public"."inspection_status" AS ENUM('none', 'coming_soon');--> statement-breakpoint
CREATE TYPE "public"."listing_status" AS ENUM('draft', 'published', 'hidden', 'sold', 'expired');--> statement-breakpoint
CREATE TYPE "public"."offer_type" AS ENUM('new', 'used');--> statement-breakpoint
CREATE TYPE "public"."payment_mode" AS ENUM('off_platform');--> statement-breakpoint
CREATE TYPE "public"."purchase_request_status" AS ENUM('pending', 'accepted', 'declined', 'withdrawn');--> statement-breakpoint
CREATE TYPE "public"."seller_type" AS ENUM('privat', 'haendler');--> statement-breakpoint
CREATE TYPE "public"."user_role" AS ENUM('user', 'admin');--> statement-breakpoint
CREATE TABLE "categories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name_de" text NOT NULL,
	"name_en" text NOT NULL,
	"parent_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "categories_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
ALTER TABLE "categories" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "condition_levels" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" "condition_code" NOT NULL,
	"label_de" text NOT NULL,
	"label_en" text NOT NULL,
	"criteria_de" text NOT NULL,
	"criteria_en" text NOT NULL,
	"sort_order" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "condition_levels_code_unique" UNIQUE("code"),
	CONSTRAINT "condition_levels_sort_order_unique" UNIQUE("sort_order")
);
--> statement-breakpoint
ALTER TABLE "condition_levels" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "fx_rates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"base" char(3) NOT NULL,
	"quote" char(3) NOT NULL,
	"rate" numeric(20, 10) NOT NULL,
	"as_of" date NOT NULL,
	"source" text DEFAULT 'ECB' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "fx_rates_base_quote_as_of_unique" UNIQUE("base","quote","as_of"),
	CONSTRAINT "fx_rates_base_iso" CHECK ("fx_rates"."base" ~ '^[A-Z]{3}$'),
	CONSTRAINT "fx_rates_quote_iso" CHECK ("fx_rates"."quote" ~ '^[A-Z]{3}$'),
	CONSTRAINT "fx_rates_rate_positive" CHECK ("fx_rates"."rate" > 0),
	CONSTRAINT "fx_rates_source_ecb" CHECK ("fx_rates"."source" = 'ECB')
);
--> statement-breakpoint
ALTER TABLE "fx_rates" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "listing_media" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"listing_id" uuid NOT NULL,
	"storage_path" text NOT NULL,
	"width" integer,
	"height" integer,
	"exif_stripped" boolean DEFAULT false NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "listing_media_width_positive" CHECK ("listing_media"."width" is null or "listing_media"."width" > 0),
	CONSTRAINT "listing_media_height_positive" CHECK ("listing_media"."height" is null or "listing_media"."height" > 0)
);
--> statement-breakpoint
ALTER TABLE "listing_media" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "listings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"seller_id" uuid NOT NULL,
	"category_id" uuid NOT NULL,
	"condition_code" "condition_code" NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"offer_type" "offer_type" NOT NULL,
	"price_amount_minor" bigint NOT NULL,
	"price_currency" char(3) NOT NULL,
	"location_country" text NOT NULL,
	"location_city" text NOT NULL,
	"shipping_options" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"customs_note" text,
	"status" "listing_status" DEFAULT 'draft' NOT NULL,
	"known_defects" text,
	"self_disclosure_confirmed" boolean DEFAULT false NOT NULL,
	"inspection_status" "inspection_status" DEFAULT 'none' NOT NULL,
	"fee_bps" integer DEFAULT 0 NOT NULL,
	"payment_mode" "payment_mode" DEFAULT 'off_platform' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "listings_price_nonnegative" CHECK ("listings"."price_amount_minor" >= 0),
	CONSTRAINT "listings_price_currency_iso" CHECK ("listings"."price_currency" ~ '^[A-Z]{3}$'),
	CONSTRAINT "listings_fee_bps_zero" CHECK ("listings"."fee_bps" = 0)
);
--> statement-breakpoint
ALTER TABLE "listings" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "profiles" (
	"id" uuid PRIMARY KEY NOT NULL,
	"display_name" text NOT NULL,
	"seller_type" "seller_type" NOT NULL,
	"country" text NOT NULL,
	"locale" text NOT NULL,
	"display_currency" char(3) NOT NULL,
	"role" "user_role" DEFAULT 'user' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "profiles_display_currency_iso" CHECK ("profiles"."display_currency" ~ '^[A-Z]{3}$')
);
--> statement-breakpoint
ALTER TABLE "profiles" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "purchase_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"listing_id" uuid NOT NULL,
	"buyer_id" uuid,
	"buyer_name" text NOT NULL,
	"buyer_email" text NOT NULL,
	"delivery_country" text NOT NULL,
	"offer_amount_minor" bigint,
	"offer_currency" char(3),
	"message" text,
	"mediator_ack" boolean DEFAULT false NOT NULL,
	"status" "purchase_request_status" DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "purchase_requests_offer_currency_iso" CHECK ("purchase_requests"."offer_currency" is null or "purchase_requests"."offer_currency" ~ '^[A-Z]{3}$'),
	CONSTRAINT "purchase_requests_offer_pair" CHECK (("purchase_requests"."offer_amount_minor" is null and "purchase_requests"."offer_currency" is null) or ("purchase_requests"."offer_amount_minor" is not null and "purchase_requests"."offer_currency" is not null)),
	CONSTRAINT "purchase_requests_offer_nonnegative" CHECK ("purchase_requests"."offer_amount_minor" is null or "purchase_requests"."offer_amount_minor" >= 0)
);
--> statement-breakpoint
ALTER TABLE "purchase_requests" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "categories" ADD CONSTRAINT "categories_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "public"."categories"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "listing_media" ADD CONSTRAINT "listing_media_listing_id_listings_id_fk" FOREIGN KEY ("listing_id") REFERENCES "public"."listings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "listings" ADD CONSTRAINT "listings_seller_id_profiles_id_fk" FOREIGN KEY ("seller_id") REFERENCES "public"."profiles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "listings" ADD CONSTRAINT "listings_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "listings" ADD CONSTRAINT "listings_condition_code_condition_levels_code_fk" FOREIGN KEY ("condition_code") REFERENCES "public"."condition_levels"("code") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchase_requests" ADD CONSTRAINT "purchase_requests_listing_id_listings_id_fk" FOREIGN KEY ("listing_id") REFERENCES "public"."listings"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchase_requests" ADD CONSTRAINT "purchase_requests_buyer_id_profiles_id_fk" FOREIGN KEY ("buyer_id") REFERENCES "public"."profiles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "categories_parent_id_idx" ON "categories" USING btree ("parent_id");--> statement-breakpoint
CREATE INDEX "listing_media_listing_id_idx" ON "listing_media" USING btree ("listing_id");--> statement-breakpoint
CREATE INDEX "listings_seller_id_idx" ON "listings" USING btree ("seller_id");--> statement-breakpoint
CREATE INDEX "listings_category_id_idx" ON "listings" USING btree ("category_id");--> statement-breakpoint
CREATE INDEX "listings_status_idx" ON "listings" USING btree ("status");--> statement-breakpoint
CREATE INDEX "purchase_requests_listing_id_idx" ON "purchase_requests" USING btree ("listing_id");--> statement-breakpoint
CREATE INDEX "purchase_requests_buyer_id_idx" ON "purchase_requests" USING btree ("buyer_id");