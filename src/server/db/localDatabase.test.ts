import { describe, expect, it } from "vitest";
import { isLocalDatabase } from "./localDatabase";

describe("isLocalDatabase", () => {
  it("accepts the local Supabase URL", () => {
    expect(
      isLocalDatabase(
        "postgresql://postgres:postgres@127.0.0.1:54322/postgres",
      ),
    ).toBe(true);
    expect(isLocalDatabase("postgresql://u:p@localhost:5432/db")).toBe(true);
  });

  it("rejects a cloud host, even if the password or query mentions localhost", () => {
    expect(
      isLocalDatabase("postgresql://u:p@db.example.com:5432/postgres"),
    ).toBe(false);
    expect(
      isLocalDatabase("postgresql://u:p%40localhost%2F@db.example.com:5432/db"),
    ).toBe(false);
    expect(
      isLocalDatabase("postgresql://u:p@db.example.com:5432/db?x=@localhost/"),
    ).toBe(false);
  });

  it("rejects a local-looking URL whose query string can override the host", () => {
    expect(
      isLocalDatabase("postgresql://u:p@localhost:5432/db?host=db.example.com"),
    ).toBe(false);
    expect(
      isLocalDatabase("postgresql://u:p@127.0.0.1:5432/db?port=6543"),
    ).toBe(false);
  });

  it("rejects an empty or invalid URL", () => {
    expect(isLocalDatabase("")).toBe(false);
    expect(isLocalDatabase("not a url")).toBe(false);
  });
});
