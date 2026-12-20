import "server-only";
import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  doublePrecision,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { activityTypeSchema, transportSchema } from "../../shared/common";

// Allowed values come from the shared Zod schemas, so names are defined in one place.
export const transportEnum = pgEnum("transport", transportSchema.enum);
export const activityTypeEnum = pgEnum(
  "activity_type",
  activityTypeSchema.enum,
);

export const trips = pgTable(
  "trips",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // Only hashes of the two links' tokens are stored, never the tokens.
    ownerTokenHash: text("owner_token_hash").notNull().unique(),
    shareTokenHash: text("share_token_hash").notNull().unique(),

    destinationName: text("destination_name").notNull(),
    destinationPlaceId: text("destination_place_id").notNull(),
    destinationLat: doublePrecision("destination_lat").notNull(),
    destinationLng: doublePrecision("destination_lng").notNull(),

    startDate: date("start_date", { mode: "string" }).notNull(),
    endDate: date("end_date", { mode: "string" }).notNull(),

    adults: integer("adults").notNull(),
    childrenAges: integer("children_ages").array().notNull().default([]),
    transport: transportEnum("transport").notNull(),

    // Optional: where the group stays (F10). All four or none (database check); the API
    // schema (accommodation in src/shared/trip.ts, step 4) enforces it too.
    accommodationName: text("accommodation_name"),
    accommodationPlaceId: text("accommodation_place_id"),
    accommodationLat: doublePrecision("accommodation_lat"),
    accommodationLng: doublePrecision("accommodation_lng"),

    autoDeleteAfterTrip: boolean("auto_delete_after_trip")
      .notNull()
      .default(false),
    // The nightly deletion job (task C3) removes trips whose date has passed.
    deleteAfter: date("delete_after", { mode: "string" }).notNull(),

    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("trips_delete_after_idx").on(table.deleteAfter),
    // Stable rules only. Product limits (group size, trip length) stay in Zod.
    check("trips_adults_min", sql`${table.adults} >= 1`),
    check(
      "trips_end_not_before_start",
      sql`${table.endDate} >= ${table.startDate}`,
    ),
    // The four accommodation columns are all filled or all empty.
    check(
      "trips_accommodation_all_or_none",
      sql`(${table.accommodationName} is null) = (${table.accommodationPlaceId} is null)
        and (${table.accommodationName} is null) = (${table.accommodationLat} is null)
        and (${table.accommodationName} is null) = (${table.accommodationLng} is null)`,
    ),
  ],
);

export const activities = pgTable(
  "activities",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // Deleting a trip deletes its activities (CLAUDE.md §5.7).
    tripId: uuid("trip_id")
      .notNull()
      .references(() => trips.id, { onDelete: "cascade" }),

    day: date("day", { mode: "string" }).notNull(),
    // "HH:mm" in the destination's local time, same format as the shared schema.
    time: text("time"),
    name: text("name").notNull(),

    // The matched place; all four are null when the place was not matched
    // (database check; src/shared/activity.ts enforces it too).
    placeName: text("place_name"),
    placeId: text("place_id"),
    placeLat: doublePrecision("place_lat"),
    placeLng: doublePrecision("place_lng"),

    type: activityTypeEnum("type").notNull().default("unknown"),
    isPlanB: boolean("is_plan_b").notNull().default(false),
  },
  (table) => [
    index("activities_trip_id_idx").on(table.tripId),
    // The four place columns are all filled or all empty.
    check(
      "activities_place_all_or_none",
      sql`(${table.placeName} is null) = (${table.placeId} is null)
        and (${table.placeName} is null) = (${table.placeLat} is null)
        and (${table.placeName} is null) = (${table.placeLng} is null)`,
    ),
  ],
);
