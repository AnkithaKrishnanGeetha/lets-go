import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { ActivityDay } from "@/shared/systemApi";
import {
  ActivityChart,
  barHeight,
  dayDescription,
  dayLabel,
} from "./activity-chart";

function days(values: [number, number][]): ActivityDay[] {
  return values.map(([tripsSaved, planBRequests], i) => ({
    day: `2026-12-${String(12 + i).padStart(2, "0")}`,
    tripsSaved,
    planBRequests,
  }));
}

describe("activity chart (REQ-5.2)", () => {
  it("draws one column with two bars for each of the 14 days", () => {
    const html = renderToStaticMarkup(
      <ActivityChart activity={days(Array(14).fill([1, 2]))} />,
    );
    expect(html.match(/data-testid="activity-day"/g)).toHaveLength(14);
    expect(html.match(/height:/g)).toHaveLength(28);
    expect(html).toContain("Trips saved");
    expect(html).toContain("Plan B requests");
    expect(html).not.toContain("No activity yet");
  });

  it("makes bar heights proportional to the busiest day", () => {
    expect(barHeight(4, 4)).toBe(100);
    expect(barHeight(1, 4)).toBe(25);
    expect(barHeight(0, 4)).toBe(0);
    const html = renderToStaticMarkup(
      <ActivityChart activity={days([[4, 1], ...Array(13).fill([0, 0])])} />,
    );
    expect(html).toContain("height:100%");
    expect(html).toContain("height:25%");
  });

  it("shows empty bars and 'No activity yet' when every day is 0 (no division by zero)", () => {
    expect(barHeight(0, 0)).toBe(0);
    const html = renderToStaticMarkup(
      <ActivityChart activity={days(Array(14).fill([0, 0]))} />,
    );
    expect(html).toContain("No activity yet");
    expect(html).not.toContain("NaN");
    expect(html.match(/height:0%/g)).toHaveLength(28);
  });

  it("describes each day for screen readers, with singular and plural", () => {
    expect(dayLabel("2026-12-25")).toBe("25 Dec");
    expect(dayLabel("2027-01-03")).toBe("3 Jan");
    expect(
      dayDescription({ day: "2026-12-25", tripsSaved: 2, planBRequests: 1 }),
    ).toBe("25 Dec: 2 trips saved, 1 Plan B request");
    expect(
      dayDescription({ day: "2026-12-24", tripsSaved: 1, planBRequests: 0 }),
    ).toBe("24 Dec: 1 trip saved, 0 Plan B requests");
    const html = renderToStaticMarkup(
      <ActivityChart activity={days(Array(14).fill([0, 0]))} />,
    );
    expect(html).toContain(
      'aria-label="12 Dec: 0 trips saved, 0 Plan B requests"',
    );
  });
});
