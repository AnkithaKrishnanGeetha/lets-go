import "server-only";

/**
 * The token of "Authorization: Bearer <token>", or "" when the header is missing or shaped differently.
 * The scheme name is matched in any case ("bearer", "BEARER"), as HTTP scheme names are case-insensitive (B-5).
 * Exactly one space between scheme and token, as apiClient sends it.
 */
export function bearerToken(request: Request): string {
  const match = /^bearer (\S+)$/i.exec(
    request.headers.get("authorization") ?? "",
  );
  return match ? match[1] : "";
}
