import { describe, expect, it } from "vitest";
import {
  E2E_PLACE_ID,
  E2E_PLACE_IDS,
  isLocalDatabaseUrl,
} from "./localDatabase";

describe("isLocalDatabaseUrl (guard for the test cleanup)", () => {
  it("accepts the local Supabase and other loopback addresses", () => {
    for (const url of [
      "postgresql://postgres:postgres@127.0.0.1:54322/postgres",
      "postgresql://postgres:postgres@localhost:54322/postgres",
      "postgresql://postgres:postgres@[::1]:54322/postgres",
    ]) {
      expect(isLocalDatabaseUrl(url)).toBe(true);
    }
  });
  it("refuses Supabase cloud and any other host", () => {
    for (const url of [
      "postgresql://postgres.abc:pw@aws-0-eu-central-1.pooler.supabase.com:5432/postgres",
      "postgresql://u:p@db.example.com/postgres",
      "postgresql://u:p@10.0.0.5:5432/postgres",
    ]) {
      expect(isLocalDatabaseUrl(url)).toBe(false);
    }
  });
  it("refuses a host that only starts or ends like a local one", () => {
    expect(isLocalDatabaseUrl("postgresql://u:p@localhost.evil.com/db")).toBe(
      false,
    );
    expect(isLocalDatabaseUrl("postgresql://u:p@evil-127.0.0.1.com/db")).toBe(
      false,
    );
    expect(
      isLocalDatabaseUrl("postgresql://u:p@127.0.0.1@evil.com:5432/db"),
    ).toBe(false);
  });
  it("refuses a query string, which can override the host in the driver", () => {
    for (const url of [
      "postgresql://u:p@localhost:5432/db?host=evil.example.com&port=6543",
      "postgresql://u:p@127.0.0.1/db?hostaddr=10.0.0.5",
      "postgresql://u:p@localhost/db?sslmode=disable",
    ]) {
      expect(isLocalDatabaseUrl(url)).toBe(false);
    }
  });
  it("refuses strings that Node's URL parser and the database driver read differently", () => {
    // postgres.js ignores "#": it connects to evil.example.com for each of these.
    for (const url of [
      "postgres://u:p@localhost#@evil.example.com/db",
      "postgres://localhost#@evil.example.com",
      "postgres://localhost#?host=evil.example.com",
      "postgres://u:p@localhost/db#x",
      "postgres://u:p@localhost@evil.example.com/db",
      "postgres://u:p@localhost/db@evil.example.com",
      "postgres://localhost\t.evil.example.com/db",
      "postgres://localhost ?host=evil.example.com",
      "postgres://u:p@localhost:5432:9999/db",
      "postgres://u:p@localhost:/db?",
    ]) {
      expect(isLocalDatabaseUrl(url)).toBe(false);
    }
  });
  it("accepts the plain shapes with and without user, port and database", () => {
    for (const url of [
      "postgres://localhost",
      "postgres://localhost/db",
      "postgres://u@localhost:54322/postgres",
      "postgres://u:p@127.0.0.1",
    ]) {
      expect(isLocalDatabaseUrl(url)).toBe(true);
    }
  });
  it("refuses a missing or broken connection string", () => {
    expect(isLocalDatabaseUrl(undefined)).toBe(false);
    expect(isLocalDatabaseUrl("")).toBe(false);
    expect(isLocalDatabaseUrl("not a url")).toBe(false);
  });
  it("tags test trips with a fixed place id", () => {
    expect(E2E_PLACE_ID).toBe("e2e-test");
  });
  it("cleans up both test destinations, and only test ones", () => {
    expect(E2E_PLACE_IDS).toContain(E2E_PLACE_ID);
    expect(E2E_PLACE_IDS).toHaveLength(2);
    for (const id of E2E_PLACE_IDS)
      expect(id.startsWith("e2e-test")).toBe(true);
  });
});
