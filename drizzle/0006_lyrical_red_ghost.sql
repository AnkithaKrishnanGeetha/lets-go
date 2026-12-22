ALTER TABLE "events" ADD COLUMN "option_ids" uuid[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "options" ADD COLUMN "position" integer DEFAULT 0 NOT NULL;