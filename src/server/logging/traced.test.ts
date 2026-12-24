import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { withRequestId } from "./requestContext";
import { DrizzleQueryError } from "drizzle-orm/errors";
import { errorCodeOf, traced } from "./traced";

let lines: string[];

beforeEach(() => {
  lines = [];
  vi.stubEnv("LOG_LEVEL", "info");
  vi.spyOn(console, "log").mockImplementation(
    (l: string) => void lines.push(l),
  );
  vi.spyOn(console, "error").mockImplementation(
    (l: string) => void lines.push(l),
  );
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe("traced", () => {
  it("logs enter, then exit, with the same file and function (debug level)", async () => {
    vi.stubEnv("LOG_LEVEL", "debug");
    const wrapped = traced(
      "providers/places.ts",
      "searchPlaces",
      async () => 5,
    );
    expect(await wrapped()).toBe(5);
    const entries = lines.map((l) => JSON.parse(l));
    expect(entries.map((e) => e.phase)).toEqual(["enter", "exit"]);
    for (const entry of entries) {
      expect(entry.file).toBe("providers/places.ts");
      expect(entry.function).toBe("searchPlaces");
    }
    expect(entries[1]).toMatchObject({ ok: true });
    expect(typeof entries[1].durationMs).toBe("number");
  });

  it("waits for an async function before logging exit", async () => {
    vi.stubEnv("LOG_LEVEL", "debug");
    const wrapped = traced("f.ts", "slow", async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    await wrapped();
    const exit = JSON.parse(lines[1]);
    expect(exit.durationMs).toBeGreaterThanOrEqual(15);
  });

  it("names the file and function at error level when it throws, even with LOG_LEVEL=info, and rethrows the same error", async () => {
    const failure = new Error("boom with secret place name");
    const wrapped = traced("providers/routes.ts", "getTravelMinutes", () => {
      throw failure;
    });
    await expect(wrapped()).rejects.toBe(failure);
    expect(lines).toHaveLength(1);
    const entry = JSON.parse(lines[0]);
    expect(entry).toMatchObject({
      level: "error",
      file: "providers/routes.ts",
      function: "getTravelMinutes",
      ok: false,
      errorCode: "Error",
    });
    expect(lines[0]).not.toContain("secret place name");
  });

  it("never logs arguments or results", async () => {
    vi.stubEnv("LOG_LEVEL", "debug");
    const wrapped = traced("f.ts", "g", async (a: string) => `result-${a}`);
    await wrapped("Café-Rossi");
    expect(lines.join("")).not.toContain("Rossi");
    expect(lines.join("")).not.toContain("result-");
  });

  it("adds the request ID when run inside withRequestId", async () => {
    vi.stubEnv("LOG_LEVEL", "debug");
    const wrapped = traced("f.ts", "g", async () => 1);
    await withRequestId("req-7", wrapped);
    expect(JSON.parse(lines[0]).requestId).toBe("req-7");
  });
});

describe("errorCodeOf", () => {
  it("uses a string code first, then the class name, else a fallback", () => {
    expect(
      errorCodeOf(Object.assign(new Error("x"), { code: "google_http_403" })),
    ).toBe("google_http_403");
    expect(errorCodeOf(new TypeError("x"))).toBe("TypeError");
    expect(errorCodeOf("text")).toBe("unknown_error");
  });

  it("uses the code of the wrapped error (cause) when the outer error has none, as with Drizzle's query errors", () => {
    const tls = Object.assign(new Error("self-signed certificate in chain"), {
      code: "SELF_SIGNED_CERT_IN_CHAIN",
    });
    const wrapped = new DrizzleQueryError("select 1", [], tls);
    expect(errorCodeOf(wrapped)).toBe("SELF_SIGNED_CERT_IN_CHAIN");
  });

  it("keeps the outer code when both have one, and falls back to the class name when the cause has no code", () => {
    const outer = Object.assign(new Error("x"), {
      code: "google_timeout",
      cause: Object.assign(new Error("y"), { code: "ECONNRESET" }),
    });
    expect(errorCodeOf(outer)).toBe("google_timeout");
    expect(errorCodeOf(new Error("x", { cause: new Error("no code") }))).toBe(
      "Error",
    );
    expect(errorCodeOf(new Error("x", { cause: "text" }))).toBe("Error");
  });
});
