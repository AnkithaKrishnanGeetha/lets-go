import type { Page } from "@playwright/test";
import { expect, test } from "./support/test";
import { createTrip, dayFromToday } from "./support/trips";

const WEATHER_API = /\/api\/v1\/trips\/[^/]+\/weather/;
const TAB_BAR = 'nav[aria-label="Trip"]';

const hours = Array.from({ length: 16 }, (_, i) => ({
  hour: `${String(i + 7).padStart(2, "0")}:00`,
  temperatureC: 18.4,
  precipitationProbability: i === 3 ? 70 : 10,
  condition: i === 3 ? "rain" : "clear",
}));

/** Answers the weather call with a fixed forecast and counts how often it is asked. */
async function mockWeather(
  page: Page,
  body: object = { status: "available", hourly: hours, rainLikely: [] },
): Promise<{ count: () => number }> {
  let calls = 0;
  await page.route(WEATHER_API, (route) => {
    calls += 1;
    return route.fulfill({ json: body });
  });
  return { count: () => calls };
}

const today = () => dayFromToday(0);
const dayUrl = (token: string, date: string) => `/trips/${token}/day/${date}`;

test.describe("daily view (REQ-3.1)", () => {
  test("opens from a day card and shows the heading, destination and Today badge", async ({
    page,
    request,
  }) => {
    await mockWeather(page);
    const token = await createTrip(request, -1, 2);
    await page.goto(`/trips/${token}`);
    await page.locator("[data-today]").click();
    await expect(page).toHaveURL(new RegExp(`/day/${today()}$`));
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "Day 2",
    );
    await expect(page.getByText("Heidelberg")).toBeVisible();
    await expect(
      page.locator("header").getByText("Today", { exact: true }),
    ).toBeVisible();
    await expect(
      page.locator(TAB_BAR).locator('[aria-current="page"]'),
    ).toHaveText("Today");
  });

  test("lists the activities in order with Indoor/Outdoor, place and Plan B", async ({
    page,
    request,
  }, testInfo) => {
    await mockWeather(page);
    const token = await createTrip(request, -1, 2, [
      {
        day: today(),
        name: "Ice cream",
      },
      {
        day: today(),
        name: "Museum",
        time: "14:00",
        type: "indoor",
        isPlanB: true,
      },
      {
        day: today(),
        name: "Castle",
        time: "09:30",
        type: "outdoor",
        placeName: "Heidelberg Castle",
      },
      {
        day: today(),
        name: "Old Bridge",
        time: "17:00",
        type: "outdoor",
        placeName: "Old bridge",
      },
    ]);
    await page.goto(dayUrl(token, today()));
    const items = page
      .locator("main ul > li")
      .filter({ hasText: /Castle|Museum|Ice cream/ });
    await expect(items).toHaveCount(3);
    // "Old bridge" repeats the name "Old Bridge", so no place line is shown for it.
    await expect(
      page.locator("main ul > li").filter({ hasText: "Old Bridge" }),
    ).not.toContainText(/Old bridge/);
    // On a laptop the label and the place line share a row (on a narrow phone they may wrap).
    const label = items.nth(0).getByText("Outdoor");
    const place = items.nth(0).getByText("Heidelberg Castle");
    const labelBox = await label.boundingBox();
    const placeBox = await place.boundingBox();
    if (testInfo.project.name === "laptop") {
      expect(Math.abs(labelBox!.y - placeBox!.y)).toBeLessThan(8);
    }
    await expect(items.nth(0)).toContainText("09:30");
    await expect(items.nth(0)).toContainText("Outdoor");
    await expect(items.nth(0)).toContainText("Heidelberg Castle");
    await expect(items.nth(1)).toContainText("Indoor");
    await expect(items.nth(1)).toContainText("Plan B");
    await expect(items.nth(2)).toContainText("No set time");
    await expect(items.nth(2)).not.toContainText(/Indoor|Outdoor/);
  });

  test("an empty day says 'No plans yet. Need ideas?' and has an enabled 'Change of plan?' on a trip day", async ({
    page,
    request,
  }) => {
    await mockWeather(page);
    const token = await createTrip(request, -1, 2);
    await page.goto(dayUrl(token, today()));
    await expect(page.getByText("No plans yet. Need ideas?")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Change of plan?" }),
    ).toBeEnabled();
  });

  test("Previous and Next go to the neighbouring days and are hidden at the ends", async ({
    page,
    request,
  }) => {
    await mockWeather(page);
    const token = await createTrip(request, -1, 2);
    const days = [-1, 0, 1, 2].map(dayFromToday);

    await page.goto(dayUrl(token, days[0]));
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "Day 1",
    );
    const days_nav = page.getByRole("navigation", { name: "Days" });
    await expect(days_nav.getByRole("link")).toHaveCount(1); // only Next
    await days_nav.getByRole("link").click();
    await expect(page).toHaveURL(new RegExp(`/day/${days[1]}$`));
    await expect(days_nav.getByRole("link")).toHaveCount(2);

    await page.goto(dayUrl(token, days[3]));
    await expect(days_nav.getByRole("link")).toHaveCount(1); // only Previous
    await days_nav.getByRole("link").click();
    await expect(page).toHaveURL(new RegExp(`/day/${days[2]}$`));
  });

  test("a date outside the trip or not a date shows 'This day isn't part of your trip'", async ({
    page,
    request,
  }) => {
    const token = await createTrip(request, -1, 2);
    for (const date of [dayFromToday(5), "2026-13-40", "abc"]) {
      await page.goto(dayUrl(token, date));
      await expect(
        page.getByRole("heading", { name: "This day isn't part of your trip" }),
      ).toBeVisible();
      await page.getByRole("link", { name: "Back to your trip" }).click();
      await expect(page).toHaveURL(new RegExp(`/trips/${token}$`));
    }
  });

  test("an unknown trip token still says the trip doesn't exist", async ({
    page,
  }) => {
    await page.goto(
      `/trips/abcdefghijklmnopqrstuvwxyz0123456789ABCDEFG/day/${today()}`,
    );
    await expect(
      page.getByRole("heading", {
        name: "This trip doesn't exist or was deleted",
      }),
    ).toBeVisible();
  });
});

test.describe("weather on the daily view (REQ-3.2)", () => {
  test("shows 16 hours with temperature and rain chance, and flags only the matching activity", async ({
    page,
    request,
  }, testInfo) => {
    await mockWeather(page, {
      status: "available",
      hourly: hours,
      rainLikely: [{ name: "Castle", time: "09:30" }],
    });
    const token = await createTrip(request, -1, 2, [
      { day: today(), name: "Castle", time: "09:30", type: "outdoor" },
      { day: today(), name: "Park", time: "11:00", type: "outdoor" },
      { day: today(), name: "Museum", time: "14:00", type: "indoor" },
    ]);
    await page.goto(dayUrl(token, today()));
    const strip = page.getByRole("list", { name: "Hourly forecast" });
    await expect(strip.locator("li")).toHaveCount(16);
    await expect(strip).toContainText("07:00");
    await expect(strip).toContainText("22:00");
    await expect(strip).toContainText("18°");
    await expect(strip).toContainText("70 %");
    // On a laptop 12 hours are visible and the rest scroll; on a phone fewer are visible.
    const visible = await strip.evaluate((el) => {
      const box = el.getBoundingClientRect();
      return [...el.children].filter((li) => {
        const r = li.getBoundingClientRect();
        return r.left >= box.left - 1 && r.right <= box.right + 1;
      }).length;
    });
    if (testInfo.project.name === "laptop") expect(visible).toBe(12);
    else expect(visible).toBeLessThan(12);
    // On the owner link the flag is the "Plan B for rain" button (F23, REQ-2.1).
    await expect(page.getByText("Plan B for rain")).toHaveCount(1);
    await expect(
      page
        .locator("main li")
        .filter({ hasText: "Castle" })
        .getByText("Plan B for rain"),
    ).toBeVisible();
  });

  test("more than 7 days ahead: 'Forecast available closer to the date' and no weather request", async ({
    page,
    request,
  }) => {
    const weather = await mockWeather(page);
    const token = await createTrip(request, 21, 23);
    await page.goto(dayUrl(token, dayFromToday(21)));
    await expect(
      page.getByText("Forecast available closer to the date"),
    ).toBeVisible();
    expect(weather.count()).toBe(0);
  });

  test("a past day shows no weather and sends no weather request", async ({
    page,
    request,
  }) => {
    const weather = await mockWeather(page);
    const token = await createTrip(request, -5, -3);
    await page.goto(dayUrl(token, dayFromToday(-4)));
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "Day 2",
    );
    await expect(page.getByRole("region", { name: "Weather" })).toHaveCount(0);
    expect(weather.count()).toBe(0);
  });

  test("a failing request shows 'Weather unavailable' with 'Try again', and Try again loads it", async ({
    page,
    request,
  }) => {
    const token = await createTrip(request, -1, 2, [
      { day: today(), name: "Castle", time: "09:30", type: "outdoor" },
    ]);
    await page.route(WEATHER_API, (route) => route.abort("failed"));
    await page.goto(dayUrl(token, today()));
    await expect(page.getByText("Weather unavailable")).toBeVisible();
    // The activities still work.
    await expect(page.getByText("Castle")).toBeVisible();

    await page.unroute(WEATHER_API);
    await mockWeather(page);
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(
      page.getByRole("list", { name: "Hourly forecast" }),
    ).toBeVisible();
    await expect(page.getByText("Weather unavailable")).toHaveCount(0);
  });

  test("when the provider is unavailable the text shows without a 'Try again' button", async ({
    page,
    request,
  }) => {
    await mockWeather(page, {
      status: "unavailable",
      hourly: [],
      rainLikely: [],
    });
    const token = await createTrip(request, -1, 2);
    await page.goto(dayUrl(token, today()));
    await expect(page.getByText("Weather unavailable")).toBeVisible();
    await expect(page.getByRole("button", { name: "Try again" })).toHaveCount(
      0,
    );
  });
});

test.describe("'Now' marker (REQ-3.1)", () => {
  test("sits between the activities before and after the time, moves with the clock, and only shows today", async ({
    page,
    request,
  }) => {
    await mockWeather(page);
    const token = await createTrip(request, -1, 2, [
      { day: today(), name: "Castle", time: "09:30", type: "outdoor" },
      { day: today(), name: "Museum", time: "14:00", type: "indoor" },
      { day: dayFromToday(1), name: "Zoo", time: "10:00", type: "outdoor" },
    ]);
    const at = new Date();
    at.setHours(10, 0, 0, 0);
    await page.clock.install({ time: at });
    await page.goto(dayUrl(token, today()));

    const marker = page.locator("[data-now-marker]");
    await expect(marker).toContainText("Now 10:00");
    const order = page
      .locator("main li")
      .filter({ hasText: /Castle|Now|Museum/ });
    await expect(order.nth(0)).toContainText("Castle");
    await expect(order.nth(1)).toContainText("Now 10:00");
    await expect(order.nth(2)).toContainText("Museum");

    // Four hours later the marker has moved below the Museum.
    await page.clock.runFor("04:01:00");
    await expect(marker).toContainText("Now 14:0");
    await expect(
      page
        .locator("main li")
        .filter({ hasText: /Museum|Now/ })
        .last(),
    ).toContainText("Now");

    await page.goto(dayUrl(token, dayFromToday(1)));
    await expect(page.getByText("Zoo")).toBeVisible();
    await expect(marker).toHaveCount(0);
  });
});
