import { describe, expect, it } from "vitest";
import { apiErrorSchema } from "./apiError";

const notFound = {
  error: {
    code: "not_found",
    message: "This trip doesn't exist or was deleted",
  },
};

describe("apiErrorSchema", () => {
  it("accepts an error without issues", () => {
    expect(apiErrorSchema.safeParse(notFound).success).toBe(true);
  });

  it("accepts an error with field issues", () => {
    expect(
      apiErrorSchema.safeParse({
        error: {
          code: "invalid_request",
          message: "Please choose a destination from the list",
          issues: [
            {
              path: "destination",
              message: "Please choose a destination from the list",
            },
          ],
        },
      }).success,
    ).toBe(true);
  });

  it("rejects an unknown code", () => {
    expect(
      apiErrorSchema.safeParse({
        error: { code: "teapot", message: "x" },
      }).success,
    ).toBe(false);
  });

  it("rejects an empty message and extra keys", () => {
    expect(
      apiErrorSchema.safeParse({ error: { code: "not_found", message: "" } })
        .success,
    ).toBe(false);
    expect(
      apiErrorSchema.safeParse({
        error: { ...notFound.error, stack: "at secret.ts:1" },
      }).success,
    ).toBe(false);
    expect(apiErrorSchema.safeParse({ ...notFound, extra: 1 }).success).toBe(
      false,
    );
  });

  it("rejects an issue without a message", () => {
    expect(
      apiErrorSchema.safeParse({
        error: {
          code: "invalid_request",
          message: "x",
          issues: [{ path: "a", message: "" }],
        },
      }).success,
    ).toBe(false);
  });
});
