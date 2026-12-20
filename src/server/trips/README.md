Feature: create, read, update and delete trips; read a pasted plan with AI; prompts and tests. Every file starts with `import "server-only"`.

Built so far (task 7):

- `createTrip(trip)` saves a trip and its activities in one transaction and returns `{ ownerToken, shareToken }`. Only the hashes are stored.
- `getTripByOwnerToken(token)` returns the trip, its deletion date and the share token, or `null` (the route answers "not found"). If the share token can no longer be re-created (`SHARE_TOKEN_SECRET` changed or lost), the trip is still returned with `shareToken: null` and a `share_token_mismatch` error is logged; nothing is written. A token that is not shaped like ours is refused without a database lookup.
- `computeDeleteAfter(endDate, autoDeleteAfterTrip)`: end + 30 days if automatic deletion is on, otherwise end + 3 calendar months (clamped to the end of a shorter month).
- `tripToRows` and `rowToTrip` convert between a Trip and database rows. `sampleTrip.ts` is test data.
- Database tests (`trips.db.test.ts`) run only against the local Supabase database.
