Feature: create, read, update and delete trips; read a pasted plan with AI; prompts and tests. Every file starts with `import "server-only"`.

Built so far (task 7):

- `createTrip(trip)` saves a trip and its activities in one transaction and returns `{ ownerToken, shareToken }`. Only the hashes are stored.
- `getTripByOwnerToken(token)` returns the trip, its deletion date and the share token, or `null` (the route answers "not found"). If the share token no longer matches the stored hash (`SHARE_TOKEN_SECRET` was changed to another valid value), the trip is still returned with `shareToken: null` and a `share_token_mismatch` error is logged; nothing is written, and share links already sent keep working. If the secret is missing or invalid it throws instead (saving a trip fails too). A token that is not shaped like ours is refused without a database lookup.
- `computeDeleteAfter(endDate, autoDeleteAfterTrip)`: end + 30 days if automatic deletion is on, otherwise end + 3 calendar months (clamped to the end of a shorter month).
- `tripToRows` and `rowToTrip` convert between a Trip and database rows. `sampleTrip.ts` is test data.
- Database tests (`trips.db.test.ts`) run only against the local Supabase database.
