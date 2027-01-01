import { describe, expect, it } from "vitest";
import {
  editTripPath,
  isSavedFlag,
  mailtoLink,
  ownerTripLink,
  ownerTripPath,
  savedTripPath,
} from "./tripLinks";

describe("tripLinks", () => {
  it("builds the owner path and the full link from the current origin", () => {
    expect(ownerTripPath("abc")).toBe("/trips/abc");
    expect(ownerTripLink("http://localhost:3000", "abc")).toBe(
      "http://localhost:3000/trips/abc",
    );
    expect(ownerTripLink("https://x.vercel.app", "abc")).toBe(
      "https://x.vercel.app/trips/abc",
    );
  });
  it("builds the Edit trip path", () => {
    expect(editTripPath("abc")).toBe("/trips/abc/edit");
  });
  it("encodes odd characters in the token", () => {
    expect(ownerTripPath("a/b?c")).toBe("/trips/a%2Fb%3Fc");
  });
  it("never puts ?saved=1 in the link you copy, only in the redirect path", () => {
    expect(ownerTripLink("https://x.app", "abc")).not.toContain("saved");
    expect(savedTripPath("abc")).toBe("/trips/abc?saved=1");
  });
  it("reads the saved flag", () => {
    expect(isSavedFlag("1")).toBe(true);
    expect(isSavedFlag(undefined)).toBe(false);
    expect(isSavedFlag("0")).toBe(false);
    expect(isSavedFlag(["1", "1"])).toBe(false);
  });
  it("builds a mailto with the subject and the full link, encoded", () => {
    const link = "https://x.app/trips/abc";
    const url = mailtoLink(link);
    expect(url.startsWith("mailto:?subject=")).toBe(true);
    const params = new URLSearchParams(url.slice("mailto:?".length));
    expect(params.get("subject")).toBe("My Let's Go? trip");
    expect(params.get("body")).toContain(link);
    expect(url).toContain(encodeURIComponent(link));
  });
});
