import { describe, expect, it } from "vitest";
import { landingTexts } from "./landing-texts";

// These strings are copied from the acceptance criteria and edge case of REQ-1.1.
describe("landing page texts (REQ-1.1)", () => {
  it("has the umbrella line and the headline", () => {
    expect(landingTexts.umbrellaLine).toBe("Your always-on travel companion");
    expect(landingTexts.headline).toBe(
      "Plans change. Your day doesn't have to.",
    );
  });

  it("has the label for the step numbers", () => {
    expect(landingTexts.stepLabel).toBe("Step");
  });

  it("has exactly 3 steps in the agreed order", () => {
    expect(landingTexts.steps.map((step) => step.title)).toEqual([
      "Add your trip",
      "Follow your day",
      "Plans change?",
    ]);
  });

  it("explains each step as in the requirement", () => {
    const [add, follow, change] = landingTexts.steps;
    expect(add.description.toLowerCase()).toContain("paste your plan");
    expect(add.description.toLowerCase()).toContain("short form");
    expect(follow.description.toLowerCase()).toContain("hourly weather");
    expect(change.description.toLowerCase()).toContain(
      "plan b in under a minute",
    );
  });

  it("has the privacy note for under the button", () => {
    expect(landingTexts.privacyNote).toBe(
      "No account needed. Your trip is deleted at the latest 3 months after it ends.",
    );
  });

  it("has the one button and the footer link", () => {
    expect(landingTexts.startButton).toBe("Start a trip");
    expect(landingTexts.privacyLink).toBe("Privacy");
  });

  it("has the message for visitors without JavaScript", () => {
    expect(landingTexts.noscript).toBe(
      "Please enable JavaScript to use Let's Go?",
    );
  });
});
