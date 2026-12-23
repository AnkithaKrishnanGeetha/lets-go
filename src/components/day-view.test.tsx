import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Activity } from "@/shared/activity";
import type { GetWeatherResponse } from "@/shared/weatherApi";
import { ActivityCard } from "./activity-card";
import { DayActions } from "./day-actions";
import { DayCard } from "./day-card";
import { cardStyle } from "./card-style";
import { DayActivities } from "./day-activities";
import { DayHeader } from "./day-header";
import { DayNotFound } from "./day-not-found";
import { DayTimeline } from "./day-timeline";
import { WeatherStrip } from "./weather-strip";

const activity = (over: Partial<Activity> & { name: string }): Activity => ({
  day: "2026-06-14",
  type: "unknown",
  isPlanB: false,
  ...over,
});

describe("day header (REQ-3.1)", () => {
  const base = {
    token: "tok",
    destination: "Heidelberg",
    date: "2026-06-14",
    dayIndex: 2,
    isToday: false,
    previous: "2026-06-13",
    next: "2026-06-15",
  };
  it("shows the day, the date and the destination below it", () => {
    const html = renderToStaticMarkup(<DayHeader {...base} />);
    expect(html).toContain("Day 2 · Sun 14 June");
    expect(html).toContain("Heidelberg");
  });
  it("shows the Today badge only on today's day", () => {
    expect(renderToStaticMarkup(<DayHeader {...base} />)).not.toContain(
      "Today",
    );
    expect(renderToStaticMarkup(<DayHeader {...base} isToday />)).toContain(
      "Today",
    );
  });
  it("labels Previous and Next with their dates and links to them", () => {
    const html = renderToStaticMarkup(<DayHeader {...base} />);
    expect(html).toContain("Sat 13 June");
    expect(html).toContain("Mon 15 June");
    expect(html).toContain('href="/trips/tok/day/2026-06-13"');
    expect(html).toContain('href="/trips/tok/day/2026-06-15"');
  });
  it("hides Previous on the first day and Next on the last day", () => {
    const first = renderToStaticMarkup(<DayHeader {...base} previous={null} />);
    expect(first).not.toContain("2026-06-13");
    expect(first).toContain("2026-06-15");
    const last = renderToStaticMarkup(<DayHeader {...base} next={null} />);
    expect(last).not.toContain("2026-06-15");
    expect(last).toContain("2026-06-13");
  });
});

describe("weather strip (REQ-3.2)", () => {
  const retry = () => {};
  const hours = Array.from({ length: 16 }, (_, i) => ({
    hour: `${String(i + 7).padStart(2, "0")}:00`,
    temperatureC: 18.4,
    precipitationProbability: 60,
    condition: "rain" as const,
  }));
  const available: GetWeatherResponse = {
    status: "available",
    hourly: hours,
    rainLikely: [],
  };
  const render = (
    window: "past" | "load" | "too_far",
    weather: Parameters<typeof WeatherStrip>[0]["weather"],
  ) =>
    renderToStaticMarkup(
      <WeatherStrip window={window} weather={weather} retry={retry} />,
    );

  it("shows 16 hours with temperature, rain chance and a described icon", () => {
    const html = render("load", { status: "ready", data: available });
    expect(html.match(/<li/g)).toHaveLength(16);
    expect(html).toContain("07:00");
    expect(html).toContain("22:00");
    expect(html).toContain("18°");
    expect(html).toContain("60 %");
    expect(html).toContain("Rain");
  });
  it("says the forecast comes closer to the date, when more than 7 days ahead", () => {
    expect(render("too_far", { status: "idle" })).toContain(
      "Forecast available closer to the date",
    );
  });
  it("shows nothing for a past day", () => {
    expect(render("past", { status: "idle" })).toBe("");
    expect(
      render("load", {
        status: "ready",
        data: { status: "past", hourly: [], rainLikely: [] },
      }),
    ).toBe("");
  });
  it("shows 'Weather unavailable' with 'Try again' when the request failed", () => {
    const html = render("load", { status: "failed" });
    expect(html).toContain("Weather unavailable");
    expect(html).toContain("Try again");
  });
  it("shows 'Weather unavailable' without a button when the provider says unavailable", () => {
    const html = render("load", {
      status: "ready",
      data: { status: "unavailable", hourly: [], rainLikely: [] },
    });
    expect(html).toContain("Weather unavailable");
    expect(html).not.toContain("Try again");
  });
  it("shows a loading text while waiting", () => {
    expect(render("load", { status: "loading" })).toContain("Loading weather…");
  });
});

describe("activity card (REQ-3.1, 3.2)", () => {
  const render = (a: Activity, rainLikely = false) =>
    renderToStaticMarkup(<ActivityCard activity={a} rainLikely={rainLikely} />);

  it("shows Outdoor or Indoor, and nothing for unknown", () => {
    expect(render(activity({ name: "Castle", type: "outdoor" }))).toContain(
      "Outdoor",
    );
    expect(render(activity({ name: "Museum", type: "indoor" }))).toContain(
      "Indoor",
    );
    const unknown = render(activity({ name: "Walk", type: "unknown" }));
    expect(unknown).not.toContain("Indoor");
    expect(unknown).not.toContain("Outdoor");
    expect(unknown).not.toContain("nknown");
  });
  it("shows the place name when there is a place, and no place line for 'Location unknown'", () => {
    const withPlace = render(
      activity({
        name: "Castle walk",
        place: {
          name: "Heidelberg Castle",
          placeId: "p",
          location: { lat: 1, lng: 2 },
        },
      }),
    );
    expect(withPlace).toContain("Heidelberg Castle");
    const without = render(activity({ name: "Castle walk" }));
    expect(without).not.toContain("<svg");
  });
  it("hides the place line when the place name repeats the activity name", () => {
    const place = {
      name: "heidelberg castle ",
      placeId: "p",
      location: { lat: 1, lng: 2 },
    };
    const same = render(activity({ name: "Heidelberg Castle", place }));
    expect(same).not.toContain("<svg");
    expect(same.match(/heidelberg castle/gi)).toHaveLength(1);
  });
  it("puts Indoor/Outdoor and the place name in the same row", () => {
    const html = render(
      activity({
        name: "Castle walk",
        type: "outdoor",
        place: {
          name: "Heidelberg Castle",
          placeId: "p",
          location: { lat: 1, lng: 2 },
        },
      }),
    );
    const row = html.match(/<div class="flex flex-wrap[^>]*>([\s\S]*?)<\/div>/);
    expect(row?.[1]).toContain("Outdoor");
    expect(row?.[1]).toContain("Heidelberg Castle");
  });
  it("shows the Plan B pill only for Plan B activities", () => {
    expect(render(activity({ name: "X", isPlanB: true }))).toContain("Plan B");
    expect(render(activity({ name: "X" }))).not.toContain("Plan B");
  });
  it("shows 'Rain likely' only when flagged", () => {
    expect(render(activity({ name: "X" }), true)).toContain("Rain likely");
    expect(render(activity({ name: "X" }), false)).not.toContain("Rain likely");
  });
});

describe("day timeline (REQ-3.1)", () => {
  const list = [
    activity({ name: "Castle", time: "09:30", type: "outdoor" }),
    activity({ name: "Lunch", time: "12:30", type: "indoor" }),
    activity({ name: "Ice cream" }),
  ];
  const render = (
    now: string | null,
    weather: GetWeatherResponse | null = null,
  ) =>
    renderToStaticMarkup(
      <DayTimeline activities={list} weather={weather} now={now} />,
    );

  it("shows the times, 'No set time' for an activity without one, in the order given", () => {
    const html = render(null);
    expect(html).toContain("09:30");
    expect(html).toContain("No set time");
    expect(html.indexOf("Castle")).toBeLessThan(html.indexOf("Lunch"));
    expect(html.indexOf("Lunch")).toBeLessThan(html.indexOf("Ice cream"));
  });
  it("has no Now marker on other days", () => {
    expect(render(null)).not.toContain("Now ");
  });
  it("puts the Now marker between the activities before and after the time", () => {
    const html = render("10:00");
    expect(html).toContain("Now 10:00");
    expect(html.indexOf("Castle")).toBeLessThan(html.indexOf("Now 10:00"));
    expect(html.indexOf("Now 10:00")).toBeLessThan(html.indexOf("Lunch"));
  });
  it("puts Now at the top before all, and after the timed ones when later than all", () => {
    expect(render("08:00").indexOf("Now 08:00")).toBeLessThan(
      render("08:00").indexOf("Castle"),
    );
    const late = render("23:00");
    expect(late.indexOf("Lunch")).toBeLessThan(late.indexOf("Now 23:00"));
    expect(late.indexOf("Now 23:00")).toBeLessThan(late.indexOf("Ice cream"));
  });
  it("flags only the matching outdoor activity as Rain likely", () => {
    const html = render(null, {
      status: "available",
      hourly: [],
      rainLikely: [{ name: "Castle", time: "09:30" }],
    });
    expect(html.match(/Rain likely/g)).toHaveLength(1);
    expect(html.indexOf("Rain likely")).toBeGreaterThan(html.indexOf("Castle"));
    expect(html.indexOf("Rain likely")).toBeLessThan(html.indexOf("Lunch"));
  });
});

describe("day not found", () => {
  it("says the day is not part of the trip and links back to the trip", () => {
    const html = renderToStaticMarkup(<DayNotFound token="tok" />);
    expect(html).toContain("This day isn&#x27;t part of your trip");
    expect(html).toContain("Back to your trip");
    expect(html).toContain('href="/trips/tok"');
  });
});

describe("empty day and owner button (REQ-3.1)", () => {
  it("says 'No plans yet. Need ideas?' for a day without activities, and no Now marker", () => {
    const html = renderToStaticMarkup(
      <DayActivities activities={[]} weather={null} now="10:00" />,
    );
    expect(html).toContain("No plans yet. Need ideas?");
    expect(html).not.toContain("Now ");
  });
  it("shows 'Change of plan?' for the owner only; disabled with the dates message outside the trip", () => {
    const trip = {
      destination: {
        name: "Heidelberg",
        placeId: "p",
        location: { lat: 49.4, lng: 8.69 },
      },
      startDate: "2026-06-14",
      endDate: "2026-06-17",
      group: { adults: 2, childrenAges: [] },
      transport: "walking_public_transport" as const,
      autoDeleteAfterTrip: false,
      activities: [],
    };
    const props = { trip, today: "2026-06-01", date: "2026-06-15" };
    const owner = renderToStaticMarkup(<DayActions role="owner" {...props} />);
    expect(owner).toMatch(
      /<button[^>]*disabled[^>]*>Change of plan\?<\/button>/,
    );
    expect(owner).toContain(
      "Plan B works on your trip days (14–17 June). To change your dates, edit your trip.",
    );
    const onTripDay = renderToStaticMarkup(
      <DayActions role="owner" {...props} today="2026-06-15" />,
    );
    expect(onTripDay).toContain("Change of plan?");
    expect(onTripDay).not.toContain("disabled");
    expect(onTripDay).toContain("min-h-11");
    expect(renderToStaticMarkup(<DayActions role="share" {...props} />)).toBe(
      "",
    );
  });
  it("is gone on a past day and disabled with 'works on the day itself' on a later day (REQ-3.1)", () => {
    const trip = {
      destination: {
        name: "Heidelberg",
        placeId: "p",
        location: { lat: 49.4, lng: 8.69 },
      },
      startDate: "2026-06-14",
      endDate: "2026-06-17",
      group: { adults: 2, childrenAges: [] },
      transport: "walking_public_transport" as const,
      autoDeleteAfterTrip: false,
      activities: [],
    };
    expect(
      renderToStaticMarkup(
        <DayActions
          role="owner"
          trip={trip}
          today="2026-06-15"
          date="2026-06-14"
        />,
      ),
    ).toBe("");
    const later = renderToStaticMarkup(
      <DayActions
        role="owner"
        trip={trip}
        today="2026-06-15"
        date="2026-06-16"
      />,
    );
    expect(later).toMatch(
      /<button[^>]*disabled[^>]*>Change of plan\?<\/button>/,
    );
    expect(later).toContain(
      "Plan B works on the day itself. To change this day&#x27;s plans, edit your trip.",
    );
  });
});

describe("Create trip look on the overview and the daily view (owner request c)", () => {
  it("gives the day card the shared white card style with dark text", () => {
    const html = renderToStaticMarkup(
      <ul>
        <DayCard
          token="tok"
          card={{
            date: "2026-06-14",
            dayIndex: 1,
            heading: "Day 1",
            activityCount: 2,
            isToday: false,
          }}
        />
      </ul>,
    );
    expect(html).toContain(cardStyle);
    expect(cardStyle).toContain("bg-white/60");
    expect(cardStyle).toContain("text-neutral-900");
    expect(html).not.toContain("bg-white/10");
  });
  it("gives the activity card the same style", () => {
    const html = renderToStaticMarkup(
      <ActivityCard
        activity={{
          day: "2026-06-14",
          name: "Castle",
          type: "outdoor",
          isPlanB: false,
        }}
        rainLikely={false}
      />,
    );
    expect(html).toContain(cardStyle);
    expect(html).not.toContain("bg-white/10");
  });
});

describe("'Change of plan?' sits at the bottom of the screen (B-28)", () => {
  it("is fixed to the bottom of the screen, above the phone tab bar, whatever the length of the day", () => {
    const html = renderToStaticMarkup(
      <DayActions
        role="owner"
        trip={{
          destination: {
            name: "Heidelberg",
            placeId: "p",
            location: { lat: 49.4, lng: 8.69 },
          },
          startDate: "2026-06-14",
          endDate: "2026-06-17",
          group: { adults: 2, childrenAges: [] },
          transport: "walking_public_transport",
          autoDeleteAfterTrip: false,
          activities: [],
        }}
        today="2026-06-01"
        date="2026-06-14"
      />,
    );
    expect(html).toMatch(/data-plan-b-actions[^>]*class="[^"]*\bfixed\b/);
    expect(html).toContain("bottom-20");
  });
});
