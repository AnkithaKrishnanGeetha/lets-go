import "server-only";
import { X509Certificate } from "node:crypto";
import { isLocalDatabase } from "./localDatabase";

/**
 * A setup problem with the database certificate. `code` is a fixed, non-secret word
 * that the server log keeps (errorCode), so a missing CA can be told apart from any
 * other failure in the Vercel logs. The public API answer stays the generic 500.
 */
export class DatabaseCaError extends Error {
  readonly code: "database_ca_missing" | "database_ca_invalid";

  constructor(code: DatabaseCaError["code"], message: string) {
    super(message);
    this.name = "DatabaseCaError";
    this.code = code;
  }
}

type ConnectionOptions = {
  ssl?: { ca: string; rejectUnauthorized: true };
};

// Exactly one PEM certificate: header line, base64 lines, footer line (real line
// breaks, so a value pasted as one line with literal "\n" is refused instead of
// failing later). A bundle of several certificates is refused on purpose.
const PEM_CERTIFICATE =
  /^-----BEGIN CERTIFICATE-----\n[A-Za-z0-9+/=\n]+\n-----END CERTIFICATE-----$/;

/**
 * Extra options for the database driver (postgres.js).
 *
 * Local database (127.0.0.1 / localhost, no query string; see isLocalDatabase):
 * DATABASE_CA_CERT may be unset or empty (as copied from .env.example); no extra
 * options, the local URL decides. Local, tests and CI stay unchanged.
 *
 * Any other database (Supabase cloud, on Vercel or anywhere else): DATABASE_CA_CERT
 * is REQUIRED and must hold Supabase's root CA certificate (public, not a secret).
 * The driver then only connects if the server's certificate was issued by that CA
 * AND carries the host name we connect to (Node's default check, not switched off
 * here). This `ssl` option wins over any `sslmode` in the URL, so a URL with
 * sslmode=require or disable cannot weaken it.
 *
 * Missing, blank or not a certificate for a cloud database: throw, so the first
 * database call fails with a clear message instead of connecting unverified.
 * The messages never contain the value or the URL.
 */
export function connectionOptions(
  databaseUrl: string,
  caCert: string | undefined,
): ConnectionOptions {
  const pem = (caCert ?? "").replace(/\r\n/g, "\n").trim();
  if (pem === "") {
    if (isLocalDatabase(databaseUrl)) return {};
    throw new DatabaseCaError(
      "database_ca_missing",
      "DATABASE_CA_CERT is required for a cloud database",
    );
  }
  if (!PEM_CERTIFICATE.test(pem) || !isParsableCertificate(pem)) {
    throw new DatabaseCaError(
      "database_ca_invalid",
      "DATABASE_CA_CERT is not a PEM certificate",
    );
  }
  return { ssl: { ca: pem, rejectUnauthorized: true } };
}

// The right shape is not enough: a truncated or half-pasted certificate still has
// the header and footer. Node's own parser refuses those.
function isParsableCertificate(pem: string): boolean {
  try {
    new X509Certificate(pem);
    return true;
  } catch {
    return false;
  }
}
