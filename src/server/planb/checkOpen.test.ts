import { describe, expect, it } from "vitest";
import { checkOpen } from "./checkOpen";
import { toMinutes } from "./time";

const hours = (opensAt: string, closesAt: string) => ({ opensAt, closesAt });

describe("checkOpen", () => {
  it("passes when open at arrival and for 60+ more minutes", () => {
    expect(checkOpen(hours("09:00", "18:00"), toMinutes("12:00"))).toBe(
      "passed",
    );
  });

  it("fails when the place closes in less than 60 minutes after arrival", () => {
    expect(checkOpen(hours("09:00", "18:00"), toMinutes("17:01"))).toBe(
      "failed",
    );
  });

  it("passes when the place closes exactly 60 minutes after arrival", () => {
    expect(checkOpen(hours("09:00", "18:00"), toMinutes("17:00"))).toBe(
      "passed",
    );
  });

  it("fails when the place is not open yet at arrival", () => {
    expect(checkOpen(hours("09:00", "18:00"), toMinutes("08:59"))).toBe(
      "failed",
    );
  });

  it("returns unknown when opening hours are unknown", () => {
    expect(checkOpen(null, toMinutes("12:00"))).toBe("unknown");
  });

  it("treats equal opening and closing times (24 hours) as always open", () => {
    expect(checkOpen(hours("00:00", "00:00"), toMinutes("23:30"))).toBe(
      "passed",
    );
    expect(checkOpen(hours("00:00", "00:00"), toMinutes("00:10"))).toBe(
      "passed",
    );
  });

  it("counts an arrival after midnight against late opening hours from the evening", () => {
    // arrival 24:30 expressed as minutes past 24:00
    expect(checkOpen(hours("18:00", "02:00"), toMinutes("24:30"))).toBe(
      "passed",
    );
    // 01:30 is less than 60 minutes before closing at 02:00
    expect(checkOpen(hours("18:00", "02:00"), toMinutes("25:30"))).toBe(
      "failed",
    );
  });

  it("does not shift tonight's overnight window into yesterday", () => {
    expect(checkOpen(hours("18:00", "02:00"), toMinutes("00:35"))).toBe(
      "failed",
    );
    expect(checkOpen(hours("18:00", "00:00"), toMinutes("00:35"))).toBe(
      "failed",
    );
  });

  it("checks a provider-mapped carryover window with the 60-minute boundary", () => {
    expect(checkOpen(hours("00:00", "02:00"), toMinutes("00:35"))).toBe(
      "passed",
    );
    expect(checkOpen(hours("00:00", "02:00"), toMinutes("01:00"))).toBe(
      "passed",
    );
    expect(checkOpen(hours("00:00", "02:00"), toMinutes("01:01"))).toBe(
      "failed",
    );
  });

  it("does not let normal daytime hours match an arrival just after midnight", () => {
    expect(checkOpen(hours("09:00", "18:00"), toMinutes("00:30"))).toBe(
      "failed",
    );
  });

  it("handles a place that closes after midnight", () => {
    expect(checkOpen(hours("18:00", "02:00"), toMinutes("21:00"))).toBe(
      "passed",
    );
    expect(checkOpen(hours("18:00", "02:00"), toMinutes("17:59"))).toBe(
      "failed",
    );
  });
});
