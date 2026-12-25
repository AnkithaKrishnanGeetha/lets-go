import { createHash } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { isAdminKey, MIN_ADMIN_KEY_LENGTH } from "./adminKey";

// A fake key for tests only (never used anywhere real).
const KEY = "test-owner-key-" + "k".repeat(40);
const hashOf = (key: string) => createHash("sha256").update(key).digest("hex");

describe("isAdminKey", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("accepts the key whose hash is in ADMIN_KEY_HASH", () => {
    vi.stubEnv("ADMIN_KEY_HASH", hashOf(KEY));
    expect(isAdminKey(KEY)).toBe(true);
  });

  it("accepts the hash in upper case or with spaces around it", () => {
    vi.stubEnv("ADMIN_KEY_HASH", `  ${hashOf(KEY).toUpperCase()}\n`);
    expect(isAdminKey(KEY)).toBe(true);
  });

  it("refuses a wrong key, an empty key and a key that only starts the same", () => {
    vi.stubEnv("ADMIN_KEY_HASH", hashOf(KEY));
    expect(isAdminKey(KEY + "x")).toBe(false);
    expect(isAdminKey(KEY.slice(0, -1))).toBe(false);
    expect(isAdminKey("other-key-" + "z".repeat(40))).toBe(false);
    expect(isAdminKey("")).toBe(false);
  });

  it("refuses a key shorter than the minimum even when its hash matches", () => {
    const short = "s".repeat(MIN_ADMIN_KEY_LENGTH - 1);
    vi.stubEnv("ADMIN_KEY_HASH", hashOf(short));
    expect(isAdminKey(short)).toBe(false);
  });

  it("is always false when ADMIN_KEY_HASH is unset, empty or not a SHA-256 hex (dashboard off)", () => {
    vi.stubEnv("ADMIN_KEY_HASH", "");
    expect(isAdminKey(KEY)).toBe(false);
    vi.stubEnv("ADMIN_KEY_HASH", KEY); // the key itself instead of its hash
    expect(isAdminKey(KEY)).toBe(false);
    vi.stubEnv("ADMIN_KEY_HASH", hashOf(KEY).slice(0, 63));
    expect(isAdminKey(KEY)).toBe(false);
    vi.stubEnv("ADMIN_KEY_HASH", "g".repeat(64));
    expect(isAdminKey(KEY)).toBe(false);
    delete process.env.ADMIN_KEY_HASH;
    expect(isAdminKey(KEY)).toBe(false);
  });
});
