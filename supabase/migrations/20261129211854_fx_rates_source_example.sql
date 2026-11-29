ALTER TABLE "fx_rates" DROP CONSTRAINT "fx_rates_source_ecb";--> statement-breakpoint
ALTER TABLE "fx_rates" ADD CONSTRAINT "fx_rates_source_known" CHECK ("fx_rates"."source" in ('ECB', 'example'));--> statement-breakpoint
COMMENT ON COLUMN "fx_rates"."source" IS 'ECB ist die spätere Live-Quelle (P5). example markiert feste Beispielkurse und ist kein EZB-Kurs.';