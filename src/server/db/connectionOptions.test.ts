import { rootCertificates } from "node:tls";
import { describe, expect, it } from "vitest";
import { connectionOptions } from "./connectionOptions";

// Any real public root certificate works as a sample PEM (Node ships them).
const PEM = rootCertificates[0];
const MESSAGE = "DATABASE_CA_CERT is not a PEM certificate";

describe("connectionOptions", () => {
  it("adds nothing when DATABASE_CA_CERT is not set (local database, tests)", () => {
    expect(connectionOptions(undefined)).toEqual({});
  });

  it("treats an empty or blank value as not set (DATABASE_CA_CERT= copied from .env.example)", () => {
    expect(connectionOptions("")).toEqual({});
    expect(connectionOptions("  \r\n\t ")).toEqual({});
  });

  it("verifies the server against the given CA, with the host name check left on", () => {
    const options = connectionOptions(PEM);
    expect(options).toEqual({ ssl: { ca: PEM, rejectUnauthorized: true } });
    expect(options.ssl).not.toHaveProperty("checkServerIdentity");
  });

  it("accepts a PEM pasted with Windows line endings or extra blank lines around it", () => {
    const pasted = `\n\n${PEM.replace(/\n/g, "\r\n")}\r\n\n`;
    expect(connectionOptions(pasted)).toEqual({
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
      expect(() => connectionOptions(value)).toThrow(MESSAGE);
      try {
        connectionOptions(value);
      } catch (error) {
        expect((error as Error).message).toBe(MESSAGE);
      }
    },
  );
});
