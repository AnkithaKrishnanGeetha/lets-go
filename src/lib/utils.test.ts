import { describe, expect, it } from "vitest";
import { cn } from "@/lib/utils";

describe("cn", () => {
  it("joins class names and skips empty or false values", () => {
    expect(cn("a", false, undefined, "", "b")).toBe("a b");
  });

  it("lets the last Tailwind class win when two conflict", () => {
    expect(cn("p-2", "p-4")).toBe("p-4");
  });
});
