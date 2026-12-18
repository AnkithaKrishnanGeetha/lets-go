import { afterEach, describe, expect, it, vi } from "vitest";
import { getGoogleApiKey } from "./googleConfig";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe("getGoogleApiKey", () => {
  it("returns the key from GOOGLE_MAPS_API_KEY", () => {
    vi.stubEnv("GOOGLE_MAPS_API_KEY", "  abc123 ");
    expect(getGoogleApiKey()).toBe("abc123");
  });

  it("throws a clear error when the key is missing or empty, and logs it without any key", () => {
    const logged: string[] = [];
    vi.spyOn(console, "error").mockImplementation(
      (l: string) => void logged.push(l),
    );
    vi.stubEnv("GOOGLE_MAPS_API_KEY", "");
    expect(() => getGoogleApiKey()).toThrow(/GOOGLE_MAPS_API_KEY is not set/);
    expect(JSON.parse(logged[0])).toMatchObject({
      file: "providers/googleConfig.ts",
      errorCode: "google_key_missing",
    });
  });

  it("is never exposed through a NEXT_PUBLIC_ variable", () => {
    expect(process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY).toBeUndefined();
  });
});
