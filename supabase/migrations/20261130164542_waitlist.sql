CREATE TABLE "waitlist" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"locale" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "waitlist_email_unique" UNIQUE("email"),
	CONSTRAINT "waitlist_email_shape" CHECK ("waitlist"."email" = lower("waitlist"."email") and char_length("waitlist"."email") between 3 and 254 and "waitlist"."email" ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'),
	CONSTRAINT "waitlist_locale_known" CHECK ("waitlist"."locale" in ('de', 'en'))
);
--> statement-breakpoint
ALTER TABLE "waitlist" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
-- anon und authenticated dürfen nur eintragen. Lesen, ändern und löschen bleiben zu.
revoke all on table public.waitlist from public, anon, authenticated;--> statement-breakpoint
grant insert (email, locale) on table public.waitlist to anon, authenticated;--> statement-breakpoint
create policy waitlist_insert
  on public.waitlist
  for insert
  to anon, authenticated
  with check (
    email = lower(email)
    and char_length(email) between 3 and 254
    and locale in ('de', 'en')
  );