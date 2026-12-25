import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ApiClientError } from "@/lib/apiClient";
import type { SystemStatus } from "@/shared/systemApi";
import { systemErrorMessage } from "./system-dashboard";
import { SystemFigures } from "./system-figures";

const OK: SystemStatus = {
  database: { status: "ok", answerMs: 38 },
  migrations: { applied: 11, latestAt: "2026-12-24T12:00:00.000Z" },
  trips: { stored: 57, dueForDeletion7d: 4 },
  activity: Array.from({ length: 14 }, (_, i) => ({
    day: `2026-12-${String(12 + i).padStart(2, "0")}`,
    tripsSaved: 1,
    planBRequests: 0,
  })),
  planB: { requested: 41, accepted: 22 },
  rateLimits: { planBPer10Min: 50, placesPerMinute: 300 },
};

describe("system figures (REQ-5.2)", () => {
  it("shows every figure when the database is ok", () => {
    const html = renderToStaticMarkup(<SystemFigures status={OK} />);
    for (const text of [
      "Database ok",
      "38 ms",
      "Migrations applied",
      ">11<",
      "24 Dec 2026",
      ">57<",
      ">4<",
      ">41<",
      ">22<",
      ">50<",
      ">300<",
      "Activity per day",
    ]) {
      expect(html).toContain(text);
    }
  });

  it("labels the migration date as its creation date, and says 'none' with no migrations", () => {
    expect(renderToStaticMarkup(<SystemFigures status={OK} />)).toContain(
      "Latest migration (created)",
    );
    const html = renderToStaticMarkup(
      <SystemFigures
        status={{ ...OK, migrations: { applied: 0, latestAt: null } }}
      />,
    );
    expect(html).toContain(">none<");
  });

  it("says 'Database unavailable' and shows the other figures as unavailable", () => {
    const html = renderToStaticMarkup(
      <SystemFigures
        status={{
          ...OK,
          database: { status: "failed", answerMs: null },
          migrations: null,
          trips: null,
          activity: null,
          planB: null,
        }}
      />,
    );
    expect(html).toContain("Database unavailable");
    expect(html).not.toContain("Database ok");
    expect(html.match(/unavailable/g)?.length).toBeGreaterThanOrEqual(8);
    expect(html).toContain(">300<"); // configured limits are still known
  });
});

describe("systemErrorMessage", () => {
  it("says 'Wrong key' for a 404 and passes other safe messages on", () => {
    expect(systemErrorMessage(new ApiClientError("Not found", 404))).toBe(
      "Wrong key",
    );
    expect(
      systemErrorMessage(
        new ApiClientError("We couldn't reach the server.", 0),
      ),
    ).toBe("We couldn't reach the server.");
    expect(systemErrorMessage(new Error("raw detail"))).toBe(
      "Something went wrong. Please try again.",
    );
  });
});
