Zod schemas and derived types (Situation, Option, Trip, API requests and responses). This is the API contract.

Trips API (`tripApi.ts`): `createTripRequestSchema` (a Trip), `createTripResponseSchema` (`ownerToken`, `shareToken`), `getTripResponseSchema` (`trip`, `deleteAfter`, `shareToken`, which is `null` when the share link is unavailable; never the owner token or a hash). A trip can have an optional `accommodation` (a whole place or nothing).

Places API (`placesApi.ts`): `searchPlacesRequestSchema` (`q`, 3–80 characters) and `searchPlacesResponseSchema` (`places`: up to 5 destinations). `destinationSchema` (in `trip.ts`) is the place shape a trip stores as its destination.

Edit trip (`editLimits.ts`): `editLimitMessages`, the past-days refusals the server sends and the edit form shows (REQ-1.6).

Plan B API (`planBApi.ts`): `planBRequestSchema` (reason, location, device date and time, optional affected activity, optional `refreshOfRequestId`; the group and transport come from the saved trip) and `planBResponseSchema` (`requestId`, up to 3 options with an optional `alreadyPlanned` note, `refreshCount`). `MAX_REFRESHES` is 3. `Situation.excludedPlaceIds` lists places already shown.
