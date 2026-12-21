import { describe, expect, it } from "vitest";
import { metadata } from "./page";

describe("trip page metadata", () => {
  it("asks search engines not to index or follow (REQ-4.1)", () => {
    expect(metadata.robots).toEqual({ index: false, follow: false });
  });
});
