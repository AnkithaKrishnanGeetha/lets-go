import "server-only";

/** The token of "Authorization: Bearer <token>", or "" when the header is missing or shaped differently. */
export function bearerToken(request: Request): string {
  const match = /^Bearer (\S+)$/.exec(
    request.headers.get("authorization") ?? "",
  );
  return match ? match[1] : "";
}
