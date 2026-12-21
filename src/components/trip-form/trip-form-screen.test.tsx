import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {} }) }));

import { TripFormScreen } from "./trip-form-screen";

describe("Create trip screen (REQ-1.4)", () => {
  const html = renderToStaticMarkup(<TripFormScreen />);

  it("has the title, a Back link and every field", () => {
    expect(html).toContain("Create your trip");
    expect(html).toContain('href="/"');
    for (const label of [
      "Destination",
      "Start date",
      "End date",
      "Adults",
      "Children&#x27;s ages",
      "How do you get around?",
      "Activities (optional)",
    ]) {
      expect(html).toContain(label);
    }
    expect(html).toContain("Up to 14 days.");
    expect(html).toContain("Add child");
    expect(html).toContain("Add activity");
    expect(html).toContain("Save trip");
  });

  it("says that the destination text is sent to Google (REQ-4.3)", () => {
    expect(html).toContain(
      "What you type here is sent to Google to find places.",
    );
  });

  it("starts with adults empty (–), walking and public transport selected, deletion unticked, no activities", () => {
    expect(html).toContain(">–<");
    const radio = (value: string) =>
      html.match(new RegExp(`<input[^>]*value="${value}"[^>]*>`))?.[0] ?? "";
    expect(radio("walking_public_transport")).toContain('checked=""');
    expect(radio("car")).not.toContain("checked");
    expect(radio("car")).not.toBe("");
    expect(html).toContain(
      "Delete my trip data automatically 30 days after my trip ends",
    );
    expect(html).toContain('aria-checked="false"');
    expect(html).not.toContain("Activity name");
  });

  it("has no text box for pasting a plan and no interests or pace (not in the MVP form)", () => {
    expect(html).not.toContain("<textarea");
    expect(html).not.toContain("Interests");
    expect(html).not.toContain("Pace");
  });

  it("shows no errors before the first Save", () => {
    expect(html).not.toContain('role="alert"');
  });

  it("uses the lake photo as decorative background", () => {
    expect(html).toContain("scenery-form");
  });
});
