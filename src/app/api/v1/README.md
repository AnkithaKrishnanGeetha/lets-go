Thin Route Handlers: read the request, validate with Zod, call `src/server/`, return JSON. No business logic here. Only entry points to the backend.

## Routes so far

| Route                       | File                     | What it does                                                           |
| --------------------------- | ------------------------ | ---------------------------------------------------------------------- |
| `POST /api/v1/trips`        | `trips/route.ts`         | Validate the trip, save it, return `{ ownerToken, shareToken }` (201). |
| `GET /api/v1/trips/{token}` | `trips/[token]/route.ts` | Open a trip by owner token (200), or 404 if unknown or deleted.        |
| `GET /api/v1/places/search` | `places/search/route.ts` | `?q=` (3–80 characters): up to 5 places for the destination field.     |

Errors always use `apiErrorSchema` (`src/shared/apiError.ts`): `{ error: { code, message, issues? } }`. Unexpected errors give a generic 500; details only go to the log.

Security headers (`Referrer-Policy: no-referrer`, `X-Robots-Tag: noindex`, `Cache-Control: no-store`) are set once for all `/api/v1/*` paths in `next.config.ts`.

`_lib/apiResponse.ts` holds the shared response helpers (not a route).
