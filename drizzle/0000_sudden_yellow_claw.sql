CREATE TYPE "public"."activity_type" AS ENUM('indoor', 'outdoor', 'unknown');--> statement-breakpoint
CREATE TYPE "public"."transport" AS ENUM('walking_public_transport', 'car');--> statement-breakpoint
CREATE TABLE "activities" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"trip_id" uuid NOT NULL,
	"day" date NOT NULL,
	"time" text,
	"name" text NOT NULL,
	"place_name" text,
	"place_id" text,
	"place_lat" double precision,
	"place_lng" double precision,
	"type" "activity_type" DEFAULT 'unknown' NOT NULL,
	"is_plan_b" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "trips" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_token_hash" text NOT NULL,
	"share_token_hash" text NOT NULL,
	"destination_name" text NOT NULL,
	"destination_place_id" text NOT NULL,
	"destination_lat" double precision NOT NULL,
	"destination_lng" double precision NOT NULL,
	"start_date" date NOT NULL,
	"end_date" date NOT NULL,
	"adults" integer NOT NULL,
	"children_ages" integer[] DEFAULT '{}' NOT NULL,
	"transport" "transport" NOT NULL,
	"accommodation_name" text,
	"accommodation_place_id" text,
	"accommodation_lat" double precision,
	"accommodation_lng" double precision,
	"auto_delete_after_trip" boolean DEFAULT false NOT NULL,
	"delete_after" date NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "trips_owner_token_hash_unique" UNIQUE("owner_token_hash"),
	CONSTRAINT "trips_share_token_hash_unique" UNIQUE("share_token_hash")
);
--> statement-breakpoint
ALTER TABLE "activities" ADD CONSTRAINT "activities_trip_id_trips_id_fk" FOREIGN KEY ("trip_id") REFERENCES "public"."trips"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "activities_trip_id_idx" ON "activities" USING btree ("trip_id");--> statement-breakpoint
CREATE INDEX "trips_delete_after_idx" ON "trips" USING btree ("delete_after");