import "server-only";
import { randomBytes } from "node:crypto";
import { hashToken } from "./hashToken";

export type NewToken = {
  /** The secret. Shown to the user once, in their link. Never store or log it. */
  token: string;
  /** Fingerprint of the token. This is the only part that goes into the database. */
  hash: string;
};

/**
 * Makes a new private token: 32 random bytes (256 bits) from Node's crypto,
 * written as base64url (43 characters, safe inside a URL).
 */
export function createToken(): NewToken {
  const token = randomBytes(32).toString("base64url");
  return { token, hash: hashToken(token) };
}
