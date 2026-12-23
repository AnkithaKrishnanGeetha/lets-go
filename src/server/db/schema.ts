import "server-only";
import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import {
  activityTypeSchema,
  disruptionTypeSchema,
  transportSchema,
} from "../../shared/common";
import type { Activity } from "../../shared/activity";
import type { Option } from "../../shared/option";

// Allowed values come from the shared Zod schemas, so names are defined in one place.
export const transportEnum = pgEnum("transport", transportSchema.enum);
export const activityTypeEnum = pgEnum(
  "activity_type",
  activityTypeSchema.enum,
);

export const disruptionTypeEnum = pgEnum(
  "disruption_type",
  disruptionTypeSchema.enum,
);
// Event types (C-G10). `plan_b_accepted` is written by the accept route (task 11c).
export const eventTypeEnum = pgEnum("event_type", [
  "plan_b_requested",
  "plan_b_refreshed",
  "plan_b_accepted",
]);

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

    // A random ID for the anonymous events (O1): not a token, not derived from one, and it
    // identifies nothing but "this trip" in the event counts.
    anonymousTripId: uuid("anonymous_trip_id")
      .notNull()
      .defaultRandom()
      .unique(),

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

// One row per "Plan B" tap (and per "Show other options"). Deleted with the trip.
export const planBRequests = pgTable(
  "plan_b_requests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tripId: uuid("trip_id")
      .notNull()
      .references(() => trips.id, { onDelete: "cascade" }),
    // The request this one refreshed ("Show other options"); null for a first request.
    refreshOfRequestId: uuid("refresh_of_request_id"),
    // 0 for a first request, 1-3 for refreshes (REQ-2.5).
    refreshCount: integer("refresh_count").notNull().default(0),
    disruptionType: disruptionTypeEnum("disruption_type").notNull(),
    // The activity this Plan B replaces, if any: the accept route (task 11c) needs it. Nothing else of
    // the situation is kept: not the caller's location and not the free text (data minimisation).
    affectedActivity: jsonb("affected_activity").$type<Activity>(),
    // The row of that activity, so accept updates exactly that row by ID (task 11c). Set to null
    // when the activity row is deleted; accept then adds the option instead.
    affectedActivityId: uuid("affected_activity_id").references(
      () => activities.id,
      { onDelete: "set null" },
    ),
    // Session state of a Plan B session (task 11c). It is kept on the FIRST request of the refresh
    // chain only: the option chosen last and the activity row that choice created or replaced.
    // Choosing again in the session changes that row by ID; the first request's row is locked
    // while this happens, so two taps at the same moment run one after the other.
    acceptedOptionId: uuid("accepted_option_id"),
    // Set to null when the activity row is deleted; the next choice then adds one.
    acceptedActivityId: uuid("accepted_activity_id").references(
      () => activities.id,
      { onDelete: "set null" },
    ),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("plan_b_requests_trip_id_idx").on(table.tripId),
    // A request can be refreshed ONCE, so a Plan B session is one straight chain (REQ-2.5). That
    // makes the limit of 3 refreshes and the "places already shown" list hold for the whole
    // session, even when a client reuses an old request ID or two taps arrive together. A first
    // request has no parent (null), and Postgres allows many nulls in a unique index.
    uniqueIndex("plan_b_requests_refresh_of_request_id_unique").on(
      table.refreshOfRequestId,
    ),
    check(
      "plan_b_requests_refresh_count_range",
      sql`${table.refreshCount} between 0 and 3`,
    ),
  ],
);

// The options shown for a request. The accept route reads the chosen one from here, never from the caller.
export const options = pgTable(
  "options",
  {
    // The Option ID the engine made (a UUID), so the API and the database agree on it.
    id: uuid("id").primaryKey(),
    requestId: uuid("request_id")
      .notNull()
      .references(() => planBRequests.id, { onDelete: "cascade" }),
    // Normal columns for what we filter on; the rest of the Option is stored as a record.
    placeId: text("place_id").notNull(),
    category: text("category").notNull(),
    // The order the cards were shown in (0 = first), so a saved answer can be replayed unchanged.
    position: integer("position").notNull().default(0),
    option: jsonb("option").$type<Option>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("options_request_id_idx").on(table.requestId)],
);

// Anonymous events for the success metric (C-G10). No trip content, and NO foreign key to the
// trip or the request: the events must outlive the trip's deletion (decision O1).
export const events = pgTable(
  "events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    type: eventTypeEnum("type").notNull(),
    anonymousTripId: uuid("anonymous_trip_id").notNull(),
    requestId: uuid("request_id").notNull(),
    // The options shown, for request and refresh events (C-G10). Only IDs: no names, no places.
    optionIds: uuid("option_ids").array().notNull().default([]),
    // The option chosen, for plan_b_accepted only.
    optionId: uuid("option_id"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("events_anonymous_trip_id_idx").on(table.anonymousTripId),
    index("events_type_idx").on(table.type),
  ],
);

// Rate-limit counters (task 11b, follow-up F5). One row per key and time window. The key is a
// hash (never a token, never an IP). Old rows are deleted by the rate-limit code itself.
export const rateLimits = pgTable(
  "rate_limits",
  {
    keyHash: text("key_hash").notNull(),
    windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
    count: integer("count").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.keyHash, table.windowStart] }),
    index("rate_limits_window_start_idx").on(table.windowStart),
    check("rate_limits_count_positive", sql`${table.count} >= 1`),
  ],
);
