Shared: rate limiting for the routes that call Google (follow-up F5). Every file starts with `import "server-only"`.

- `rateLimit.ts`: `checkRateLimit(rule, keyValue)` counts one request in a fixed time window (table `rate_limits`, one atomic upsert) and returns allowed, or refused with `retryAfterSeconds`. Refused requests are not counted. A database error is not caught: the route answers 500 (fail closed).
- `rateLimitRules.ts`: Plan B 10 per trip per 10 minutes; places search 60 per caller per minute. The optional variables `RATE_LIMIT_PLAN_B_MAX` and `RATE_LIMIT_PLACES_MAX` override the numbers (a positive whole number; anything else is ignored).
- `callerKey.ts`: the caller for the public places search = HMAC of the first `x-forwarded-for` entry with `RATE_LIMIT_SECRET`. No header: everyone shares one "unknown" bucket. This is only trustworthy on Vercel, which overwrites `x-forwarded-for`; a proxy that appends to it would let a caller choose their bucket.

Privacy: the key is hashed again before it is stored, so a Plan B counter cannot be linked to a trip's token hash. A hashed IP is kept only until its window has ended plus about an hour (cleanup in `rateLimit.ts`). The privacy page (task 15) must say so. The log shows only `rate_limited` and the scope, never a key, an IP or a token.
