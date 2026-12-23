CREATE TYPE "public"."disruption_type" AS ENUM('rain', 'tired', 'bored', 'sick', 'traffic', 'free_text');--> statement-breakpoint
CREATE TYPE "public"."event_type" AS ENUM('plan_b_requested', 'plan_b_refreshed', 'plan_b_accepted');--> statement-breakpoint
CREATE TABLE "events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"type" "event_type" NOT NULL,
	"anonymous_trip_id" uuid NOT NULL,
	"request_id" uuid NOT NULL,
	"option_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "options" (
	"id" uuid PRIMARY KEY NOT NULL,
	"request_id" uuid NOT NULL,
	"place_id" text NOT NULL,
	"category" text NOT NULL,
	"option" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "plan_b_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"trip_id" uuid NOT NULL,
	"refresh_of_request_id" uuid,
	"refresh_count" integer DEFAULT 0 NOT NULL,
	"disruption_type" "disruption_type" NOT NULL,
	"affected_activity" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "plan_b_requests_refresh_count_range" CHECK ("plan_b_requests"."refresh_count" between 0 and 3)
);
--> statement-breakpoint
ALTER TABLE "trips" ADD COLUMN "anonymous_trip_id" uuid DEFAULT gen_random_uuid() NOT NULL;--> statement-breakpoint
ALTER TABLE "options" ADD CONSTRAINT "options_request_id_plan_b_requests_id_fk" FOREIGN KEY ("request_id") REFERENCES "public"."plan_b_requests"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plan_b_requests" ADD CONSTRAINT "plan_b_requests_trip_id_trips_id_fk" FOREIGN KEY ("trip_id") REFERENCES "public"."trips"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "events_anonymous_trip_id_idx" ON "events" USING btree ("anonymous_trip_id");--> statement-breakpoint
CREATE INDEX "events_type_idx" ON "events" USING btree ("type");--> statement-breakpoint
CREATE INDEX "options_request_id_idx" ON "options" USING btree ("request_id");--> statement-breakpoint
CREATE INDEX "plan_b_requests_trip_id_idx" ON "plan_b_requests" USING btree ("trip_id");--> statement-breakpoint
ALTER TABLE "trips" ADD CONSTRAINT "trips_anonymous_trip_id_unique" UNIQUE("anonymous_trip_id");