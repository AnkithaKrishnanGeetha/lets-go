ALTER TABLE "activities" ADD CONSTRAINT "activities_place_all_or_none" CHECK (("activities"."place_name" is null) = ("activities"."place_id" is null)
        and ("activities"."place_name" is null) = ("activities"."place_lat" is null)
        and ("activities"."place_name" is null) = ("activities"."place_lng" is null));--> statement-breakpoint
ALTER TABLE "trips" ADD CONSTRAINT "trips_adults_min" CHECK ("trips"."adults" >= 1);--> statement-breakpoint
ALTER TABLE "trips" ADD CONSTRAINT "trips_end_not_before_start" CHECK ("trips"."end_date" >= "trips"."start_date");--> statement-breakpoint
ALTER TABLE "trips" ADD CONSTRAINT "trips_accommodation_all_or_none" CHECK (("trips"."accommodation_name" is null) = ("trips"."accommodation_place_id" is null)
        and ("trips"."accommodation_name" is null) = ("trips"."accommodation_lat" is null)
        and ("trips"."accommodation_name" is null) = ("trips"."accommodation_lng" is null));