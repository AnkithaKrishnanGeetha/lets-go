import { rootCertificates } from "node:tls";
import { describe, expect, it } from "vitest";
import { connectionOptions } from "./connectionOptions";

// Any real public root certificate works as a sample PEM (Node ships them).
const PEM = rootCertificates[0];
const MESSAGE = "DATABASE_CA_CERT is not a PEM certificate";

const LOCAL = "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const CLOUD =
  "postgresql://postgres.ref@aws-0-eu-central-1.pooler.supabase.com:5432/postgres?sslmode=verify-full";
const REQUIRED = "DATABASE_CA_CERT is required for a cloud database";

describe("connectionOptions", () => {
  it("adds nothing for the local database when DATABASE_CA_CERT is not set (local, tests, CI)", () => {
    expect(connectionOptions(LOCAL, undefined)).toEqual({});
    expect(
      connectionOptions("postgresql://u:p@localhost:5432/db", undefined),
    ).toEqual({});
  });

  it("treats an empty or blank value as not set for the local database (DATABASE_CA_CERT= copied from .env.example)", () => {
    expect(connectionOptions(LOCAL, "")).toEqual({});
    expect(connectionOptions(LOCAL, "  \r\n\t ")).toEqual({});
  });

  it.each([
    ["missing", undefined],
    ["empty", ""],
    ["blank", "  \n\t "],
  ])(
    "refuses a cloud database when the CA is %s, whatever sslmode the URL has",
    (_name, value) => {
      for (const url of [
        CLOUD,
        CLOUD.replace("verify-full", "require"),
        CLOUD.replace("verify-full", "disable"),
        CLOUD.replace("?sslmode=verify-full", ""),
        // A local host with a query string is not trusted as local (see isLocalDatabase).
        `${LOCAL}?host=db.example.com`,
      ]) {
        expect(() => connectionOptions(url, value)).toThrow(REQUIRED);
      }
    },
  );

  it("gives each certificate problem a stable, non-secret code for the server log", () => {
    expect(() => connectionOptions(CLOUD, undefined)).toThrow(
      expect.objectContaining({ code: "database_ca_missing" }),
    );
    expect(() => connectionOptions(CLOUD, "not-a-certificate")).toThrow(
      expect.objectContaining({ code: "database_ca_invalid" }),
    );
  });

  it("never repeats the URL in the missing-CA message", () => {
    try {
      connectionOptions(CLOUD, undefined);
    } catch (error) {
      expect((error as Error).message).toBe(REQUIRED);
    }
    expect.assertions(1);
  });

  it("verifies the server against the given CA, with the host name check left on", () => {
    const options = connectionOptions(CLOUD, PEM);
    expect(options).toEqual({ ssl: { ca: PEM, rejectUnauthorized: true } });
    expect(options.ssl).not.toHaveProperty("checkServerIdentity");
  });

  it("accepts a PEM pasted with Windows line endings or extra blank lines around it", () => {
    const pasted = `\n\n${PEM.replace(/\n/g, "\r\n")}\r\n\n`;
    expect(connectionOptions(CLOUD, pasted)).toEqual({
      ssl: { ca: PEM, rejectUnauthorized: true },
    });
  });

  it.each([
    ["not a certificate", "not-a-certificate"],
    [
      "a private key",
      "-----BEGIN PRIVATE KEY-----\nAAAA\n-----END PRIVATE KEY-----",
    ],
    ["pasted as one line with literal \\n", PEM.replace(/\n/g, "\\n")],
    [
      "header without body",
      "-----BEGIN CERTIFICATE-----\n-----END CERTIFICATE-----",
    ],
    [
      "only blank lines between header and footer",
      "-----BEGIN CERTIFICATE-----\n\n\n-----END CERTIFICATE-----",
    ],
    [
      "the right shape but no real certificate",
      "-----BEGIN CERTIFICATE-----\nAAAA\n-----END CERTIFICATE-----",
    ],
    [
      "truncated (half pasted)",
      `${PEM.slice(0, 200)}\n-----END CERTIFICATE-----`,
    ],
    ["a bundle of two certificates", `${PEM}\n${rootCertificates[1]}`],
  ])(
    "refuses a value that is %s, without repeating the value",
    (_name, value) => {
      expect(() => connectionOptions(CLOUD, value)).toThrow(MESSAGE);
      try {
        connectionOptions(CLOUD, value);
      } catch (error) {
        expect((error as Error).message).toBe(MESSAGE);
      }
    },
  );
});
