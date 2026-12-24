import "server-only";
import { X509Certificate } from "node:crypto";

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
 * Locally DATABASE_CA_CERT is not set (or empty, as copied from .env.example): no
 * extra options, the URL decides. On Vercel the URL says sslmode=verify-full, so a
 * missing CA still refuses Supabase's certificate instead of connecting unverified.
 * In the cloud (Vercel) it holds the text of Supabase's root CA certificate (public,
 * not a secret). Then the driver only connects if the server's certificate was issued
 * by that CA AND carries the host name we connect to (Node's default check, not
 * switched off here). An `ssl` option given here wins over `sslmode` in the URL.
 *
 * Set but not a certificate (a typo, a key, pasted as one line): throw, so a broken
 * setting is found at the first database call instead of silently connecting unverified.
 * The message never contains the value.
 */
export function connectionOptions(
  caCert: string | undefined,
): ConnectionOptions {
  const pem = (caCert ?? "").replace(/\r\n/g, "\n").trim();
  if (pem === "") return {};
  if (!PEM_CERTIFICATE.test(pem) || !isParsableCertificate(pem)) {
    throw new Error("DATABASE_CA_CERT is not a PEM certificate");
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
