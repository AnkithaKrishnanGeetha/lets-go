import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { resolveDatabaseUrl } from "./databaseUrl";

function folderWith(files: Record<string, string>): string {
  const folder = mkdtempSync(path.join(tmpdir(), "e2e-env-"));
  for (const [name, content] of Object.entries(files)) {
    writeFileSync(path.join(folder, name), content);
  }
  return folder;
}

describe("resolveDatabaseUrl (finds the database the way Next does)", () => {
  it("prefers a real environment variable over every file", () => {
    const folder = folderWith({ ".env.local": "DATABASE_URL=from-file" });
    expect(resolveDatabaseUrl(folder, { DATABASE_URL: "from-env" })).toBe(
      "from-env",
    );
  });
  it("reads the files in Next's order: .env.development.local first", () => {
    const folder = folderWith({
      ".env": "DATABASE_URL=a",
      ".env.development": "DATABASE_URL=b",
      ".env.local": "DATABASE_URL=c",
      ".env.development.local": "DATABASE_URL=d",
    });
    expect(resolveDatabaseUrl(folder, {})).toBe("d");
  });
  it("falls through files without the variable", () => {
    const folder = folderWith({
      ".env.local": "OTHER=1",
      ".env": "DATABASE_URL=from-dot-env",
    });
    expect(resolveDatabaseUrl(folder, {})).toBe("from-dot-env");
  });
  it("stops at the first place that defines it, even with an empty value (like Next)", () => {
    const folder = folderWith({
      ".env.local": "DATABASE_URL=",
      ".env": "DATABASE_URL=postgres://u:p@cloud.example.com/db",
    });
    expect(resolveDatabaseUrl(folder, {})).toBe("");
    expect(resolveDatabaseUrl(folder, { DATABASE_URL: "" })).toBe("");
  });
  it("gives undefined when nothing sets it (the guard then refuses)", () => {
    expect(resolveDatabaseUrl(folderWith({}), {})).toBeUndefined();
    expect(resolveDatabaseUrl(folderWith({ ".env": "" }), {})).toBeUndefined();
  });
});
