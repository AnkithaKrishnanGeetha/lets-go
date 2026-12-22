import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DevStubPage } from "./dev-stub-page";
import { TripTabBar } from "./trip-tab-bar";

const base = {
  role: "owner" as const,
  token: "tok",
  startDate: "2026-06-13",
  endDate: "2026-06-15",
  today: "2026-06-14",
  pathname: "/trips/tok",
};
const render = (over: Partial<Parameters<typeof TripTabBar>[0]> = {}) =>
  renderToStaticMarkup(<TripTabBar {...base} {...over} />);

describe("tab bar (REQ-1.7)", () => {
  it("shows four tabs for the owner and two for the share link", () => {
    const owner = render();
    for (const label of ["Today", "Trip", "Share", "Settings"]) {
      expect(owner).toContain(label);
    }
    const share = render({ role: "share" });
    expect(share).toContain("Today");
    expect(share).toContain("Trip");
    expect(share).not.toContain("Share");
    expect(share).not.toContain("Settings");
  });

  it("links Today straight to today's day when today is in the trip", () => {
    const html = render();
    expect(html).toContain('href="/trips/tok/day/2026-06-14"');
    expect(html).not.toContain("aria-disabled");
    expect(html).not.toContain("Your trip");
  });

  it("greys out Today, with no link and a hint, before the trip", () => {
    const html = render({ today: "2026-06-12" });
    expect(html).toContain('aria-disabled="true"');
    expect(html).not.toContain("/day/");
    expect(html).toContain("Your trip starts on 13 June");
  });

  it("greys out Today after the trip", () => {
    const html = render({ today: "2026-06-16" });
    expect(html).toContain('aria-disabled="true"');
    expect(html).toContain("Your trip has ended");
  });

  it("marks only the current tab", () => {
    const html = render({ pathname: "/trips/tok/share" });
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    const current = html
      .split("<li ")
      .filter((li) => li.includes("aria-current"));
    expect(current).toHaveLength(1);
    expect(current[0]).toContain("Share");
  });

  it("makes every tab at least 44 px high, also the greyed-out Today", () => {
    for (const today of ["2026-06-14", "2026-06-12"]) {
      const items = render({ today }).split("<li ").slice(1);
      expect(items).toHaveLength(4);
      for (const item of items) expect(item).toContain("min-h-14");
    }
  });

  it("stays visible above the background photo from laptop width", () => {
    // A static nav is painted below the absolutely positioned photo (stacking bug found in review).
    expect(render()).toMatch(/md:relative/);
    expect(render()).not.toMatch(/md:static/);
  });

  it("makes the hint readable (not tiny or faded) and lets the page leave room for it", () => {
    const html = render({ today: "2026-06-12" });
    const hint = /<p [^>]*id="today-hint"[^>]*>/.exec(html)?.[0] ?? "";
    expect(hint).toContain("text-sm");
    expect(hint).toMatch(/text-white(?!\/)/);
    expect(html).toContain("data-has-hint");
    expect(render()).not.toContain("data-has-hint");
  });

  it("is a labelled nav", () => {
    expect(render()).toContain('aria-label="Trip"');
  });

  it("links the greyed-out Today to its hint for screen readers", () => {
    const html = render({ today: "2026-06-12" });
    expect(html).toContain('role="link"');
    expect(html).toContain('aria-describedby="today-hint"');
    expect(html).toContain('id="today-hint"');
  });
});

describe("development stub page", () => {
  it("is clearly marked as a stub", () => {
    const html = renderToStaticMarkup(
      <DevStubPage title="Share" image="/images/scenery-share.jpg" />,
    );
    expect(html).toContain("Development stub");
    expect(html).toContain("Coming soon");
    expect(html).toContain("<h1");
  });
});
