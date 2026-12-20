import "server-only";

// Exactly what createToken makes: 32 random bytes as base64url = 43 characters.
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

/**
 * True only for a string shaped like a token we could have created.
 * Routes check this first, so garbage or oversized input is answered with "not found"
 * without hashing it or touching the database.
 */
export function isWellFormedToken(value: unknown): value is string {
  return typeof value === "string" && TOKEN_PATTERN.test(value);
}
