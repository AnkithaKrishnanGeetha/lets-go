import { describe, expect, it } from "vitest";
import { validForm } from "./sampleForm";
import { validateTripForm } from "./validateTripForm";

describe("start date in the past (REQ-1.4)", () => {
  const form = (startDate: string, endDate: string) =>
    validForm({ startDate, endDate, activities: [] });

  it("is allowed up to 14 days back", () => {
    expect(
      validateTripForm(form("2026-12-07", "2026-12-23"), "2026-12-21").ok,
    ).toBe(false); // 17 days: refused for length, not for the start date
    const result = validateTripForm(
      form("2026-12-07", "2026-12-20"),
      "2026-12-21",
    );
    expect(result.ok).toBe(true);
  });

  it("is refused from 15 days back, with a message at the start date", () => {
    const result = validateTripForm(
      form("2026-12-06", "2026-12-10"),
      "2026-12-21",
    );
    if (result.ok) throw new Error("expected an error");
    expect(result.errors.startDate).toBe(
      "The start date can't be more than 14 days in the past",
    );
  });
});
