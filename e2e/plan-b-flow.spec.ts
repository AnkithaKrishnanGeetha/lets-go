import type { Page } from "@playwright/test";
import { expect, test } from "./support/test";
import {
  activitiesOfTrip,
  deleteTripOf,
  eventsOfTrip,
  seedPlanBRequest,
  type SeededRequest,
} from "./support/planBData";
import { E2E_PLACE_ID } from "./support/localDatabase";
import {
  createTrip,
  dayAndMonth,
  dayFromToday,
  freezeClock,
} from "./support/trips";

// The whole Plan B flow (task 11e, REQ-2.1, 2.5, 2.6, F23). The Plan B REQUEST is mocked in the
// browser (no Google call); the request and its options are saved in the local database first,
// and the ACCEPT runs for real against it. So the "requested" event row below is written by the
// test helper, not by the app: the request route's own event is checked by
// src/server/planb/requestPlanB.db.test.ts. The "accepted" row is the app's own.

const PLAN_B_API = /\/api\/v1\/trips\/[^/]+\/plan-b$/;
const ACCEPT_API = /\/api\/v1\/plan-b\/[^/]+\/accept$/;
const WEATHER_API = /\/api\/v1\/trips\/[^/]+\/weather/;
const PLACES_API = /\/api\/v1\/places\/search/;
const today = () => dayFromToday(0);
const dayUrl = (token: string) => `/trips/${token}/day/${today()}`;
const TOAST = "Plan updated. Your group sees it when they reload the link.";

async function mockWeather(page: Page, rainLikely: object[] = []) {
  await page.route(WEATHER_API, (route) =>
    route.fulfill({ json: { status: "available", hourly: [], rainLikely } }),
  );
}

/** Serves the seeded requests, one per call (the last repeats); `delayMs` shows the waiting state. */
async function mockPlanB(
  page: Page,
  requests: SeededRequest[],
  delayMs = 0,
): Promise<{ bodies: () => Record<string, unknown>[] }> {
  const bodies: Record<string, unknown>[] = [];
  let index = 0;
  await page.route(PLAN_B_API, async (route) => {
    bodies.push(route.request().postDataJSON());
    const next = requests[Math.min(index++, requests.length - 1)];
    if (delayMs) await new Promise((resolve) => setTimeout(resolve, delayMs));
    // The API sends the options without the database's extra columns.
    await route.fulfill({ json: next });
  });
  return { bodies: () => bodies };
}

async function open(page: Page, token: string) {
  await page.goto(dayUrl(token));
  await page.getByRole("button", { name: "Change of plan?" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
}

async function startRainWithSkip(page: Page) {
  await page.getByRole("button", { name: "Rain", exact: true }).click();
  await page.getByRole("button", { name: /^Skip, use / }).click();
}

const chooseButtons = (page: Page) =>
  page.getByRole("button", { name: "Choose this" });
const card = (page: Page, name: string) =>
  page.getByRole("listitem").filter({ hasText: name });

/** A trip day with one outdoor activity "Zoo" at 15:00; the browser clock is 10:00. */
async function zooTrip(page: Page, request: Parameters<typeof createTrip>[0]) {
  await freezeClock(page, "10:00");
  await mockWeather(page);
  return createTrip(request, -1, 2, [
    { day: today(), name: "Zoo", time: "15:00", type: "outdoor" },
  ]);
}

test.describe("Choose this, confirm and toast (REQ-2.6)", () => {
  test("Rain -> options -> Choose this -> Confirm: the activity is replaced, marked Plan B, the toast shows and goes, and the events hold request and accept without trip content", async ({
    page,
    request,
  }) => {
    const token = await zooTrip(page, request);
    const set = await seedPlanBRequest(token, ["Museum A", "Museum B"], {
      affectedName: "Zoo",
    });
    await mockPlanB(page, [set]);
    await open(page, token);
    await startRainWithSkip(page);
    await expect(page.getByText("Instead of: Zoo")).toBeVisible();

    await chooseButtons(page).first().click();
    await expect(
      page.getByText("Please check any booked activities yourself"),
    ).toBeVisible();
    await page.getByRole("button", { name: "Confirm" }).click();

    // The pop-up closes; the daily view shows the new activity with the Plan B badge.
    await expect(page.getByRole("dialog")).toBeHidden();
    const planBCard = page.getByRole("heading", { name: /Museum A/ });
    await expect(planBCard).toBeVisible();
    await expect(planBCard.getByText("Plan B", { exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: /Zoo/ })).toHaveCount(0);
    // The toast has no button and disappears after a few seconds.
    const toast = page.getByText(TOAST);
    await expect(toast).toBeVisible();
    await expect(page.locator("[data-toast]").getByRole("button")).toHaveCount(
      0,
    );
    await expect(toast).toBeHidden({ timeout: 8000 });
    // The focus is back on "Change of plan?" (B-23).
    await expect(
      page.getByRole("button", { name: "Change of plan?" }),
    ).toBeFocused();

    // The database: one saved activity marked Plan B, and the two anonymous events (the first
    // one is the helper's copy of what the request route writes; the accept row is the app's).
    const activities = await activitiesOfTrip(token);
    expect(activities.map((a) => [a.name, a.is_plan_b])).toEqual([
      ["Museum A", true],
    ]);
    const events = await eventsOfTrip(token);
    expect(events.map((event) => event.type)).toEqual([
      "plan_b_requested",
      "plan_b_accepted",
    ]);
    expect(events[1]).toMatchObject({
      request_id: set.requestId,
      option_id: set.options[0].id,
    });
    // No trip content: only IDs and a time. No column holds a name or text.
    const text = JSON.stringify(events);
    for (const secret of ["Zoo", "Museum", "Heidelberg", "e2e-"]) {
      expect(text).not.toContain(secret);
    }
    expect(Object.keys(events[1]).sort()).toEqual([
      "anonymous_trip_id",
      "created_at",
      "id",
      "option_id",
      "option_ids",
      "request_id",
      "type",
    ]);
  });

  test("Cancel changes nothing and sends nothing", async ({
    page,
    request,
  }) => {
    const token = await zooTrip(page, request);
    const set = await seedPlanBRequest(token, ["Museum A"], {
      affectedName: "Zoo",
    });
    await mockPlanB(page, [set]);
    let accepts = 0;
    page.on("request", (r) => {
      if (ACCEPT_API.test(r.url())) accepts++;
    });
    await open(page, token);
    await startRainWithSkip(page);
    await chooseButtons(page).first().click();
    await page.getByRole("button", { name: "Cancel" }).click();
    await expect(
      page.getByText("Please check any booked activities yourself"),
    ).toBeHidden();
    // The pop-up is still open with its cards.
    await expect(chooseButtons(page)).toHaveCount(1);
    await page.getByRole("button", { name: "Close" }).click();
    await expect(page.getByRole("heading", { name: /Zoo/ })).toBeVisible();
    expect(accepts).toBe(0);
    expect((await activitiesOfTrip(token)).map((a) => a.name)).toEqual(["Zoo"]);
    expect((await eventsOfTrip(token)).map((e) => e.type)).toEqual([
      "plan_b_requested",
    ]);
  });

  test("Confirm shows a loading state and disables both buttons while saving", async ({
    page,
    request,
  }) => {
    const token = await zooTrip(page, request);
    const set = await seedPlanBRequest(token, ["Museum A"], {
      affectedName: "Zoo",
    });
    await mockPlanB(page, [set]);
    await page.route(ACCEPT_API, async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 800));
      await route.continue();
    });
    await open(page, token);
    await startRainWithSkip(page);
    await chooseButtons(page).first().click();
    await page.getByRole("button", { name: "Confirm" }).click();
    await expect(page.getByRole("button", { name: "Saving…" })).toBeDisabled();
    await expect(page.getByRole("button", { name: "Cancel" })).toBeDisabled();
    await expect(page.getByText(TOAST)).toBeVisible();
  });

  test("choosing again in the same session changes the earlier choice; Show other options still works after a choice", async ({
    page,
    request,
  }) => {
    const token = await zooTrip(page, request);
    const first = await seedPlanBRequest(token, ["Museum A", "Museum B"], {
      affectedName: "Zoo",
    });
    const second = await seedPlanBRequest(token, ["Cafe C", "Cafe D"], {
      affectedName: "Zoo",
      refreshOf: first.requestId,
    });
    const mock = await mockPlanB(page, [first, second]);
    await open(page, token);
    await startRainWithSkip(page);
    await chooseButtons(page).first().click();
    await page.getByRole("button", { name: "Confirm" }).click();
    await expect(page.getByRole("heading", { name: /Museum A/ })).toBeVisible();

    // Back in the same pop-up: the earlier options are still there, and Show other options works.
    await page.getByRole("button", { name: "Change of plan?" }).click();
    await expect(card(page, "Museum B")).toBeVisible();
    await page.getByRole("button", { name: "Show other options" }).click();
    await expect(card(page, "Cafe C")).toBeVisible();
    // It is a refresh of the same session (not a new first request).
    expect(mock.bodies()[1]).toMatchObject({
      refreshOfRequestId: first.requestId,
    });
    await chooseButtons(page).first().click();
    await page.getByRole("button", { name: "Confirm" }).click();
    await expect(page.getByRole("dialog")).toBeHidden();

    // The same activity was changed: no second Plan B activity, Museum A is gone.
    await expect(page.getByRole("heading", { name: /Cafe C/ })).toBeVisible();
    await expect(page.getByRole("heading", { name: /Museum A/ })).toHaveCount(
      0,
    );
    const activities = await activitiesOfTrip(token);
    expect(activities.map((a) => a.name)).toEqual(["Cafe C"]);

    // An option of the EARLIER set can still be chosen: it sends that set's own request ID.
    await page.getByRole("button", { name: "Change of plan?" }).click();
    await page.getByRole("button", { name: "Earlier options" }).click();
    await chooseButtons(page).nth(1).click();
    await page.getByRole("button", { name: "Confirm" }).click();
    await expect(page.getByRole("heading", { name: /Museum B/ })).toBeVisible();
    expect((await activitiesOfTrip(token)).map((a) => a.name)).toEqual([
      "Museum B",
    ]);
    const accepted = (await eventsOfTrip(token)).filter(
      (event) => event.type === "plan_b_accepted",
    );
    expect(accepted.map((event) => event.request_id)).toEqual([
      first.requestId,
      second.requestId,
      first.requestId,
    ]);
  });
});

test.describe("from the Create trip screen (plan row 11)", () => {
  test("create trip in the form -> Change of plan? -> Rain -> options -> Choose this -> Confirm -> Plan B + toast", async ({
    page,
  }) => {
    // Trips made in the form have activity type "unknown" until the AI reading (REQ-1.3) sets
    // it, so "Plan B for rain" cannot show on them yet: the rain Plan B starts from the button.
    await freezeClock(page, "10:00");
    await mockWeather(page);
    await page.route(PLACES_API, (route) =>
      route.fulfill({
        json: {
          places: [
            {
              name: "Heidelberg",
              placeId: E2E_PLACE_ID,
              location: { lat: 49.4, lng: 8.69 },
            },
          ],
        },
      }),
    );
    await page.goto("/trips/new");
    await page.getByRole("combobox", { name: "Destination" }).fill("Heidel");
    await page.getByRole("option", { name: "Heidelberg" }).click();
    await page.getByLabel("Start date").fill(today());
    await page.getByLabel("End date").fill(dayFromToday(1));
    await page.getByRole("button", { name: "More adults" }).click();
    await page.getByRole("button", { name: "More adults" }).click();
    await page.getByRole("button", { name: "Add activity" }).click();
    await page.getByLabel("Day", { exact: true }).selectOption(today());
    await page.getByLabel("Time (optional)").fill("15:00");
    await page.getByLabel("Activity name", { exact: true }).fill("Zoo");
    await page.getByRole("button", { name: "Save trip" }).click();
    await expect(page).toHaveURL(/\/trips\/[^/?]+\?saved=1$/);
    const token = new URL(page.url()).pathname.split("/")[2];
    await page.getByRole("button", { name: "Go to my trip" }).click();

    const set = await seedPlanBRequest(token, ["Museum A", "Museum B"], {
      affectedName: "Zoo",
    });
    await mockPlanB(page, [set]);
    await page.getByRole("link", { name: "Open today" }).click();
    await page.getByRole("button", { name: "Change of plan?" }).click();
    await startRainWithSkip(page);
    await expect(page.getByText("Instead of: Zoo")).toBeVisible();
    await chooseButtons(page).first().click();
    await expect(
      page.getByRole("dialog", { name: "Choose this place?" }),
    ).toContainText("Museum A");
    await page.getByRole("button", { name: "Confirm" }).click();
    const planBCard = page.getByRole("heading", { name: /Museum A/ });
    await expect(planBCard.getByText("Plan B", { exact: true })).toBeVisible();
    await expect(page.getByText(TOAST)).toBeVisible();
    expect((await eventsOfTrip(token)).map((event) => event.type)).toEqual([
      "plan_b_requested",
      "plan_b_accepted",
    ]);
  });
});

test.describe("after a choice (PR #36 review)", () => {
  test("Change location then Skip names the activity that replaced Zoo, and the new options show", async ({
    page,
    request,
  }) => {
    const token = await zooTrip(page, request);
    const first = await seedPlanBRequest(token, ["Museum A"], {
      affectedName: "Zoo",
    });
    const mock = await mockPlanB(page, [first]);
    await open(page, token);
    await startRainWithSkip(page);
    await chooseButtons(page).first().click();
    await page.getByRole("button", { name: "Confirm" }).click();
    await expect(page.getByRole("heading", { name: /Museum A/ })).toBeVisible();
    // The next request (a new session) is real-looking: it must name Museum A, not Zoo.
    const second = await seedPlanBRequest(token, ["Cafe C"], {
      affectedName: "Museum A",
    });
    await page.unroute(PLAN_B_API);
    const next = await mockPlanB(page, [second]);
    await page.getByRole("button", { name: "Change of plan?" }).click();
    await page.getByRole("button", { name: "Change location" }).click();
    await page.getByRole("button", { name: /^Skip, use / }).click();
    await expect(card(page, "Cafe C")).toBeVisible();
    expect(mock.bodies()).toHaveLength(1);
    expect(next.bodies()[0]).toMatchObject({
      affectedActivity: { name: "Museum A", time: "10:00" },
    });
    await chooseButtons(page).first().click();
    await page.getByRole("button", { name: "Confirm" }).click();
    await expect(page.getByRole("heading", { name: /Cafe C/ })).toBeVisible();
    expect((await activitiesOfTrip(token)).map((a) => a.name)).toEqual([
      "Cafe C",
    ]);
  });

  test("a slow reload of an earlier choice never puts it back on screen", async ({
    page,
    request,
  }) => {
    const token = await zooTrip(page, request);
    const set = await seedPlanBRequest(token, ["Museum A", "Museum B"], {
      affectedName: "Zoo",
    });
    await mockPlanB(page, [set]);
    await open(page, token);
    await startRainWithSkip(page);
    // The first reload after a choice answers late; later ones answer at once.
    let gets = 0;
    await page.route(/\/api\/v1\/trips\/[^/]+$/, async (route) => {
      if (route.request().method() !== "GET") return route.continue();
      gets++;
      if (gets === 1) {
        const response = await route.fetch();
        await new Promise((resolve) => setTimeout(resolve, 2500));
        return route.fulfill({ response });
      }
      return route.continue();
    });
    await chooseButtons(page).first().click();
    await page.getByRole("button", { name: "Confirm" }).click();
    await page.getByRole("button", { name: "Change of plan?" }).click();
    await chooseButtons(page).nth(1).click();
    await page.getByRole("button", { name: "Confirm" }).click();
    await expect(page.getByRole("heading", { name: /Museum B/ })).toBeVisible();
    await page.waitForTimeout(3000); // the slow first reload has answered by now
    await expect(page.getByRole("heading", { name: /Museum B/ })).toBeVisible();
    await expect(page.getByRole("heading", { name: /Museum A/ })).toHaveCount(
      0,
    );
  });
});

test.describe("focus around the confirmation (PR #36 review)", () => {
  test("Cancel, Escape and a failed save give the focus back to the tapped Choose this", async ({
    page,
    request,
  }) => {
    const token = await zooTrip(page, request);
    const set = await seedPlanBRequest(token, ["Museum A", "Museum B"], {
      affectedName: "Zoo",
    });
    await mockPlanB(page, [set]);
    await open(page, token);
    await startRainWithSkip(page);
    const second = chooseButtons(page).nth(1);
    await second.click();
    await page.getByRole("button", { name: "Cancel" }).click();
    await expect(second).toBeFocused();
    await second.click();
    // Wait until the confirmation is really open (its Escape handler is set up after it renders).
    await expect(
      page.getByRole("dialog", { name: "Choose this place?" }),
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(
      page.getByRole("dialog", { name: "Choose this place?" }),
    ).toBeHidden();
    await expect(second).toBeFocused();
    await page.route(ACCEPT_API, (route) =>
      route.fulfill({
        status: 500,
        json: { error: { code: "server_error", message: "x" } },
      }),
    );
    await second.click();
    await page.getByRole("button", { name: "Confirm" }).click();
    await expect(
      page.getByText("Something went wrong. Try again."),
    ).toBeVisible();
    await expect(second).toBeFocused();
  });
});

test.describe("errors while choosing (REQ-2.6)", () => {
  test("a 404 while the trip still exists says Plan B isn't available (switched off), not that the trip is gone", async ({
    page,
    request,
  }) => {
    const token = await zooTrip(page, request);
    const set = await seedPlanBRequest(token, ["Museum A"], {
      affectedName: "Zoo",
    });
    await mockPlanB(page, [set]);
    await open(page, token);
    await startRainWithSkip(page);
    await page.route(ACCEPT_API, (route) =>
      route.fulfill({
        status: 404,
        json: { error: { code: "not_found", message: "Not found." } },
      }),
    );
    await chooseButtons(page).first().click();
    await page.getByRole("button", { name: "Confirm" }).click();
    await expect(page.getByText("Plan B isn't available yet.")).toBeVisible();
    await expect(page.getByText("This trip no longer exists.")).toHaveCount(0);
  });

  test("saved, but the day cannot be reloaded: the toast asks to reload the page", async ({
    page,
    request,
  }) => {
    const token = await zooTrip(page, request);
    const set = await seedPlanBRequest(token, ["Museum A"], {
      affectedName: "Zoo",
    });
    await mockPlanB(page, [set]);
    await open(page, token);
    await startRainWithSkip(page);
    await chooseButtons(page).first().click();
    // From now on the trip itself cannot be loaded (the accept still goes through).
    await page.route(/\/api\/v1\/trips\/[^/]+$/, (route) =>
      route.request().method() === "GET"
        ? route.abort("internetdisconnected")
        : route.continue(),
    );
    await page.getByRole("button", { name: "Confirm" }).click();
    await expect(
      page.getByText("Plan updated. Reload the page to see it."),
    ).toBeVisible();
    await expect(page.getByText(TOAST)).toHaveCount(0);
    expect((await activitiesOfTrip(token)).map((a) => a.name)).toEqual([
      "Museum A",
    ]);
  });

  async function toConfirm(
    page: Page,
    request: Parameters<typeof createTrip>[0],
  ) {
    const token = await zooTrip(page, request);
    const set = await seedPlanBRequest(token, ["Museum A", "Museum B"], {
      affectedName: "Zoo",
    });
    await mockPlanB(page, [set]);
    await open(page, token);
    await startRainWithSkip(page);
    await chooseButtons(page).first().click();
    return token;
  }
  const confirm = (page: Page) =>
    page.getByRole("button", { name: "Confirm" }).click();

  test("trip deleted meanwhile: 'This trip no longer exists.' and the pop-up stays open", async ({
    page,
    request,
  }) => {
    const token = await toConfirm(page, request);
    await deleteTripOf(token);
    await confirm(page);
    await expect(page.getByText("This trip no longer exists.")).toBeVisible();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(chooseButtons(page)).toHaveCount(2);
    await expect(page.getByText(TOAST)).toHaveCount(0);
  });

  test("outside the trip dates and an invalid request show their messages", async ({
    page,
    request,
  }) => {
    await toConfirm(page, request);
    await page.route(ACCEPT_API, (route) =>
      route.fulfill({
        status: 400,
        json: { error: { code: "outside_trip_dates", message: "x" } },
      }),
    );
    await confirm(page);
    await expect(
      page.getByText(
        /Plan B works on your trip days \(.+\)\. To change your dates/,
      ),
    ).toBeVisible();
    await page.unroute(ACCEPT_API);
    await page.route(ACCEPT_API, (route) =>
      route.fulfill({
        status: 400,
        json: { error: { code: "invalid_request", message: "x" } },
      }),
    );
    await chooseButtons(page).first().click();
    await confirm(page);
    await expect(page.getByText(/couldn't use that option/)).toBeVisible();
    await expect(chooseButtons(page)).toHaveCount(2);
  });

  test("offline shows the offline message; trying again works once the network is back", async ({
    page,
    request,
  }) => {
    const token = await toConfirm(page, request);
    await page.route(ACCEPT_API, (route) =>
      route.abort("internetdisconnected"),
    );
    await confirm(page);
    await expect(page.getByText(/You're offline/)).toBeVisible();
    await page.unroute(ACCEPT_API);
    await chooseButtons(page).first().click();
    await confirm(page);
    await expect(page.getByText(TOAST)).toBeVisible();
    expect((await activitiesOfTrip(token)).map((a) => a.name)).toEqual([
      "Museum A",
    ]);
  });
});

test.describe("Plan B for rain (F23, REQ-2.1)", () => {
  const rainy = [{ name: "Zoo", time: "15:00" }];

  test("is a button on the owner link; one tap shows the waiting line and the results, with no reason or location step", async ({
    page,
    request,
  }) => {
    await freezeClock(page, "10:00");
    await mockWeather(page, rainy);
    const token = await createTrip(request, -1, 2, [
      { day: today(), name: "Zoo", time: "15:00", type: "outdoor" },
    ]);
    const set = await seedPlanBRequest(token, ["Museum A", "Museum B"], {
      affectedName: "Zoo",
    });
    const mock = await mockPlanB(page, [set], 700);
    await page.goto(dayUrl(token));
    await page.getByRole("button", { name: "Plan B for rain" }).click();
    // While waiting: where the location goes (decision 24). No reason or location step shown.
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(
      page.getByText(/sent to Google and our weather provider/),
    ).toBeVisible();
    await expect(page.getByText("Where are you?")).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Tired", exact: true }),
    ).toHaveCount(0);
    await expect(page.getByText("Instead of: Zoo")).toBeVisible();
    // No device permission: the trip destination is used, silently.
    expect(mock.bodies()).toHaveLength(1);
    expect(mock.bodies()[0]).toMatchObject({
      disruption: { type: "rain" },
      location: { lat: 49.4, lng: 8.69 },
      affectedActivity: { name: "Zoo", time: "15:00" },
    });
    await expect(
      page.getByText(/Could not|couldn't get your location/),
    ).toHaveCount(0);
    // The results can be chosen like any others; the focus then goes to "Change of plan?" (the
    // rain button went away with the replaced activity, B-23).
    await chooseButtons(page).first().click();
    await page.getByRole("button", { name: "Confirm" }).click();
    await expect(page.getByRole("heading", { name: /Museum A/ })).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Change of plan?" }),
    ).toBeFocused();
  });

  test("a reason tapped after it does not reuse the trip destination silently: the location step opens", async ({
    page,
    request,
  }) => {
    await freezeClock(page, "10:00");
    await mockWeather(page, rainy);
    const token = await createTrip(request, -1, 2, [
      { day: today(), name: "Zoo", time: "15:00", type: "outdoor" },
    ]);
    const set = await seedPlanBRequest(token, ["Museum A"], {
      affectedName: "Zoo",
    });
    const mock = await mockPlanB(page, [set]);
    await page.goto(dayUrl(token));
    await page.getByRole("button", { name: "Plan B for rain" }).click();
    await expect(page.getByText("Instead of: Zoo")).toBeVisible();
    await page.getByRole("button", { name: "Change reason" }).click();
    await page.getByRole("button", { name: "Tired", exact: true }).click();
    await expect(page.getByText("Where are you?")).toBeVisible();
    await expect(page.getByText(/sent to Google/)).toBeVisible();
    expect(mock.bodies()).toHaveLength(1);
  });

  test("is offered on today's activities only; another trip day keeps the static 'Rain likely'", async ({
    page,
    request,
  }) => {
    await freezeClock(page, "10:00");
    await mockWeather(page, [{ name: "Castle", time: "11:00" }]);
    const token = await createTrip(request, -1, 2, [
      { day: dayFromToday(1), name: "Castle", time: "11:00", type: "outdoor" },
    ]);
    await page.goto(`/trips/${token}/day/${dayFromToday(1)}`);
    await expect(page.getByText("Rain likely")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Plan B for rain" }),
    ).toHaveCount(0);
  });

  test("uses the device position when the browser already allows it", async ({
    browser,
    request,
  }) => {
    const context = await browser.newContext({
      geolocation: { latitude: 49.41, longitude: 8.7 },
      permissions: ["geolocation"],
    });
    const page = await context.newPage();
    await freezeClock(page, "10:00");
    await mockWeather(page, rainy);
    const token = await createTrip(request, -1, 2, [
      { day: today(), name: "Zoo", time: "15:00", type: "outdoor" },
    ]);
    const set = await seedPlanBRequest(token, ["Museum A"], {
      affectedName: "Zoo",
    });
    const mock = await mockPlanB(page, [set]);
    await page.goto(dayUrl(token));
    await page.getByRole("button", { name: "Plan B for rain" }).click();
    await expect(page.getByText("Instead of: Zoo")).toBeVisible();
    expect(mock.bodies()[0].location).toEqual({ lat: 49.41, lng: 8.7 });
    await context.close();
  });

  test("allowed but the device gives nothing: falls back to the trip destination without a message", async ({
    browser,
    request,
  }) => {
    // Permission granted, so the device is really asked, and it fails (position unavailable).
    const context = await browser.newContext({ permissions: ["geolocation"] });
    const page = await context.newPage();
    await page.addInitScript(() => {
      (window as unknown as { asked: number }).asked = 0;
      navigator.geolocation.getCurrentPosition = (_ok, fail) => {
        (window as unknown as { asked: number }).asked++;
        fail?.({ code: 2 } as GeolocationPositionError);
      };
    });
    await freezeClock(page, "10:00");
    await mockWeather(page, rainy);
    const token = await createTrip(request, -1, 2, [
      { day: today(), name: "Zoo", time: "15:00", type: "outdoor" },
    ]);
    const set = await seedPlanBRequest(token, ["Museum A"], {
      affectedName: "Zoo",
    });
    const mock = await mockPlanB(page, [set]);
    await page.goto(dayUrl(token));
    await page.getByRole("button", { name: "Plan B for rain" }).click();
    await expect(page.getByText("Instead of: Zoo")).toBeVisible();
    expect(mock.bodies()[0].location).toEqual({ lat: 49.4, lng: 8.69 });
    expect(
      await page.evaluate(() => (window as unknown as { asked: number }).asked),
    ).toBe(1);
    await expect(page.getByText(/couldn't get your location/)).toHaveCount(0);
    await context.close();
  });
});

test.describe("location already allowed (B-27)", () => {
  test("a reason tap starts at once with the device position and the waiting line; no location step", async ({
    browser,
    request,
  }) => {
    const context = await browser.newContext({
      geolocation: { latitude: 49.41, longitude: 8.7 },
      permissions: ["geolocation"],
    });
    const page = await context.newPage();
    const token = await zooTrip(page, request);
    const set = await seedPlanBRequest(token, ["Museum A"], {
      affectedName: "Zoo",
    });
    const mock = await mockPlanB(page, [set], 600);
    await open(page, token);
    await page.getByRole("button", { name: "Rain", exact: true }).click();
    await expect(
      page.getByText(/sent to Google and our weather provider/),
    ).toBeVisible();
    await expect(page.getByText("Where are you?")).toHaveCount(0);
    await expect(page.getByText("Instead of: Zoo")).toBeVisible();
    expect(mock.bodies()).toHaveLength(1);
    expect(mock.bodies()[0].location).toEqual({ lat: 49.41, lng: 8.7 });
    await context.close();
  });

  test("granted but the device gives nothing: the location step opens with its message", async ({
    browser,
    request,
  }) => {
    const context = await browser.newContext({ permissions: ["geolocation"] });
    const page = await context.newPage();
    await page.addInitScript(() => {
      navigator.geolocation.getCurrentPosition = (_ok, fail) =>
        fail?.({ code: 2 } as GeolocationPositionError);
    });
    const token = await zooTrip(page, request);
    await mockPlanB(page, [await seedPlanBRequest(token, ["Museum A"])]);
    await open(page, token);
    await page.getByRole("button", { name: "Rain", exact: true }).click();
    await expect(page.getByText("Where are you?")).toBeVisible();
    await expect(page.getByText(/couldn't get your location/)).toBeVisible();
    await context.close();
  });
});

test.describe("pop-up details (B-22, B-23)", () => {
  test("Escape in the place box closes only the suggestion list; a second Escape closes the pop-up and focus returns to the button", async ({
    page,
    request,
  }) => {
    const token = await zooTrip(page, request);
    await page.route(PLACES_API, (route) =>
      route.fulfill({
        json: {
          places: [
            {
              name: "Heidelberg Hbf",
              placeId: "station",
              location: { lat: 49.403, lng: 8.675 },
            },
          ],
        },
      }),
    );
    await open(page, token);
    await page.getByRole("button", { name: "Rain", exact: true }).click();
    await page.getByRole("button", { name: "Enter a place instead" }).click();
    await page.getByRole("combobox").fill("Heidel");
    await expect(
      page.getByRole("option", { name: /Heidelberg Hbf/ }),
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("option")).toHaveCount(0);
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(
      page.getByRole("button", { name: "Change of plan?" }),
    ).toBeFocused();
  });
});

test.describe("'Change of plan?' at the bottom of the screen (B-28)", () => {
  test("on an empty day the button sits at the bottom of the screen, not under the heading", async ({
    page,
    request,
  }) => {
    await mockWeather(page);
    const token = await createTrip(request, -1, 2);
    await page.goto(dayUrl(token));
    const button = page.getByRole("button", { name: "Change of plan?" });
    await expect(button).toBeVisible();
    const box = await button.boundingBox();
    const viewport = page.viewportSize()!;
    expect(box!.y + box!.height).toBeGreaterThan(viewport.height - 130);
  });
});

test.describe("the plan changed while Plan B was looking (C4 review)", () => {
  const PLAN_CHANGED =
    "Your plan changed while we were looking. Please try again.";
  const TRIP_API = /\/api\/v1\/trips\/[^/?]+$/;

  /** Edits the trip for real (Edit trip's PATCH): deletes the Zoo or moves it to tomorrow. */
  async function editZoo(
    request: Parameters<typeof createTrip>[0],
    token: string,
    change: "delete" | "tomorrow",
  ) {
    const current = await (await request.get(`/api/v1/trips/${token}`)).json();
    type Row = { name: string; day: string };
    const activities = current.trip.activities as Row[];
    const saved = await request.patch(
      `/api/v1/trips/${token}?today=${today()}`,
      {
        data: {
          ...current.trip,
          activities:
            change === "delete"
              ? activities.filter((a) => a.name !== "Zoo")
              : activities.map((a) =>
                  a.name === "Zoo" ? { ...a, day: dayFromToday(1) } : a,
                ),
        },
      },
    );
    expect(saved.ok()).toBe(true);
  }

  const planChangedAnswer = {
    status: 400,
    json: {
      error: {
        code: "invalid_request",
        message: PLAN_CHANGED,
        issues: [{ path: "affectedActivity", message: PLAN_CHANGED }],
      },
    },
  };

  /**
   * Serves the Plan B request: the answers listed by call number (1-based) come from `script`,
   * every other call gets the seeded options. Records every body.
   */
  async function mockSearches(
    page: Page,
    set: SeededRequest,
    script: Record<number, () => Promise<object>>,
  ) {
    const bodies: Record<string, unknown>[] = [];
    await page.route(PLAN_B_API, async (route) => {
      bodies.push(route.request().postDataJSON());
      const scripted = script[bodies.length];
      await route.fulfill(scripted ? await scripted() : { json: set });
    });
    return bodies;
  }

  for (const change of ["delete", "tomorrow"] as const) {
    test(`the Zoo is ${change === "delete" ? "deleted" : "moved to tomorrow"} during the search: the specific message shows, and Try again reloads the plan and doesn't send the Zoo again`, async ({
      page,
      request,
    }) => {
      const token = await zooTrip(page, request);
      const set = await seedPlanBRequest(token, ["Museum A", "Museum B"]);
      const bodies = await mockSearches(page, set, {
        1: async () => {
          await editZoo(request, token, change);
          return planChangedAnswer;
        },
      });

      await open(page, token);
      await startRainWithSkip(page);
      expect(bodies[0]).toMatchObject({ affectedActivity: { name: "Zoo" } });
      await expect(page.getByText(PLAN_CHANGED)).toBeVisible();
      await expect(page.getByText("Something went wrong")).toHaveCount(0);

      await page.getByRole("button", { name: "Try again" }).click();

      await expect(chooseButtons(page).first()).toBeVisible();
      expect(bodies).toHaveLength(2);
      expect(bodies[1]).not.toHaveProperty("affectedActivity");
      // The day behind the pop-up was reloaded too: the Zoo is no longer on today's plan.
      await page.keyboard.press("Escape");
      await expect(page.getByRole("heading", { name: /Zoo/ })).toHaveCount(0);
    });
  }

  test("a reload that fails keeps the need to reload: the next Try again reloads and still doesn't send the Zoo", async ({
    page,
    request,
  }) => {
    const token = await zooTrip(page, request);
    const set = await seedPlanBRequest(token, ["Museum A"]);
    const bodies = await mockSearches(page, set, {
      1: async () => {
        await editZoo(request, token, "delete");
        return planChangedAnswer;
      },
    });
    await open(page, token);
    await startRainWithSkip(page);
    await expect(page.getByText(PLAN_CHANGED)).toBeVisible();

    // The first reload fails (no connection): nothing is searched, an error shows.
    let tripReads = 0;
    await page.route(TRIP_API, async (route) => {
      if (route.request().method() !== "GET") return route.fallback();
      tripReads += 1;
      return tripReads === 1 ? route.abort("failed") : route.fallback();
    });
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(page.getByText(/offline|went wrong/i)).toBeVisible();
    expect(bodies).toHaveLength(1);

    // The next Try again reloads (now it works) before searching.
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(chooseButtons(page).first()).toBeVisible();
    expect(tripReads).toBeGreaterThanOrEqual(2);
    expect(bodies).toHaveLength(2);
    expect(bodies[1]).not.toHaveProperty("affectedActivity");
  });

  test("Try again loads the trip once and the day shows that same plan, even if any later trip load would fail", async ({
    page,
    request,
  }) => {
    const token = await zooTrip(page, request);
    const set = await seedPlanBRequest(token, ["Museum A"]);
    await mockSearches(page, set, {
      1: async () => {
        await editZoo(request, token, "delete");
        return planChangedAnswer;
      },
    });
    await open(page, token);
    await startRainWithSkip(page);
    await expect(page.getByText(PLAN_CHANGED)).toBeVisible();

    // Only the next trip load works; every one after it fails (a flaky connection).
    let tripReads = 0;
    await page.route(TRIP_API, async (route) => {
      if (route.request().method() !== "GET") return route.fallback();
      tripReads += 1;
      return tripReads === 1 ? route.fallback() : route.abort("failed");
    });
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(chooseButtons(page).first()).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(page.getByRole("heading", { name: /Zoo/ })).toHaveCount(0);
    expect(tripReads).toBe(1);
  });

  test("the plan changes during Show other options: Try again reloads the plan too, and doesn't send the Zoo", async ({
    page,
    request,
  }) => {
    const token = await zooTrip(page, request);
    const first = await seedPlanBRequest(token, ["Museum A", "Museum B"], {
      affectedName: "Zoo",
    });
    const second = await seedPlanBRequest(token, ["Museum C"], {
      refreshOf: first.requestId,
    });
    const bodies = await mockSearches(page, second, {
      1: async () => ({ json: first }),
      2: async () => {
        await editZoo(request, token, "delete");
        return planChangedAnswer;
      },
    });
    await open(page, token);
    await startRainWithSkip(page);
    await expect(page.getByText("Instead of: Zoo")).toBeVisible();

    await page.getByRole("button", { name: "Show other options" }).click();
    await expect(page.getByText(PLAN_CHANGED)).toBeVisible();
    expect(bodies[1]).toMatchObject({ affectedActivity: { name: "Zoo" } });

    await page.getByRole("button", { name: "Try again" }).click();
    await expect(card(page, "Museum C")).toBeVisible();
    await expect(page.getByText(PLAN_CHANGED)).toHaveCount(0);
    expect(bodies).toHaveLength(3);
    expect(bodies[2]).not.toHaveProperty("affectedActivity");
    expect(bodies[2]).toMatchObject({ refreshOfRequestId: first.requestId });
  });

  test("leaving the day while Try again reloads the plan: no search is sent afterwards", async ({
    page,
    request,
  }) => {
    const token = await zooTrip(page, request);
    const set = await seedPlanBRequest(token, ["Museum A"]);
    const bodies = await mockSearches(page, set, {
      1: async () => {
        await editZoo(request, token, "delete");
        return planChangedAnswer;
      },
    });
    await open(page, token);
    await startRainWithSkip(page);
    await expect(page.getByText(PLAN_CHANGED)).toBeVisible();

    // Hold the reload until the traveller has left the day.
    let releaseReload = () => {};
    const reloadHeld = new Promise<void>(
      (resolve) => (releaseReload = resolve),
    );
    let reloadStarted = () => {};
    const started = new Promise<void>((resolve) => (reloadStarted = resolve));
    await page.route(TRIP_API, async (route) => {
      if (route.request().method() !== "GET") return route.fallback();
      reloadStarted();
      await reloadHeld;
      return route.fallback().catch(() => {}); // the page may have cancelled it
    });
    await page.getByRole("button", { name: "Try again" }).click();
    await started;

    await page.keyboard.press("Escape");
    await page.getByRole("link", { name: "Trip" }).click();
    await expect(
      page.getByRole("heading", { name: "Your days" }),
    ).toBeVisible();
    releaseReload();
    await page.waitForTimeout(500);
    expect(bodies).toHaveLength(1);
  });
});

test.describe("the confirmation says exactly what changes (REQ-2.6, decision #46)", () => {
  test("a set for the Zoo: the confirmation says 'This replaces Zoo (15:00).' and Confirm replaces exactly the Zoo", async ({
    page,
    request,
  }) => {
    const token = await zooTrip(page, request);
    const set = await seedPlanBRequest(token, ["Museum A"], {
      affectedName: "Zoo",
    });
    await mockPlanB(page, [set]);
    await open(page, token);
    await startRainWithSkip(page);
    await expect(page.getByText("Instead of: Zoo")).toBeVisible();

    await chooseButtons(page).first().click();
    await expect(page.getByText("This replaces Zoo (15:00).")).toBeVisible();
    await page.getByRole("button", { name: "Confirm" }).click();

    await expect(page.getByRole("dialog")).toBeHidden();
    const activities = await activitiesOfTrip(token);
    expect(activities.map((a) => [a.name, a.is_plan_b])).toEqual([
      ["Museum A", true],
    ]);
  });

  test("a set without a target: 'Ideas for now', the confirmation says it is added, and the Zoo stays", async ({
    page,
    request,
  }) => {
    const token = await zooTrip(page, request);
    const set = await seedPlanBRequest(token, ["Museum A"]);
    await mockPlanB(page, [set]);
    await open(page, token);
    await startRainWithSkip(page);
    await expect(page.getByText("Ideas for now")).toBeVisible();

    await chooseButtons(page).first().click();
    await expect(
      page.getByText("This is added to today's plan."),
    ).toBeVisible();
    await page.getByRole("button", { name: "Confirm" }).click();

    await expect(page.getByRole("dialog")).toBeHidden();
    const names = (await activitiesOfTrip(token)).map((a) => a.name).sort();
    expect(names).toEqual(["Museum A", "Zoo"]);
  });

  test("an edit moves the Zoo while the confirmation is open: Confirm is refused, nothing changes, and the next search reloads the plan first", async ({
    page,
    request,
  }) => {
    const token = await zooTrip(page, request);
    const first = await seedPlanBRequest(token, ["Museum A", "Museum B"], {
      affectedName: "Zoo",
    });
    const second = await seedPlanBRequest(token, ["Museum C"], {
      refreshOf: first.requestId,
    });
    await mockPlanB(page, [first, second]);
    await open(page, token);
    await startRainWithSkip(page);
    await chooseButtons(page).first().click();
    await expect(page.getByText("This replaces Zoo (15:00).")).toBeVisible();

    // Meanwhile the partner moves the Zoo to tomorrow (Edit trip, by ID).
    const current = await (await request.get(`/api/v1/trips/${token}`)).json();
    const moved = await request.patch(
      `/api/v1/trips/${token}?today=${today()}`,
      {
        data: {
          ...current.trip,
          activities: current.trip.activities.map(
            (a: { name: string; day: string }) =>
              a.name === "Zoo" ? { ...a, day: dayFromToday(1) } : a,
          ),
        },
      },
    );
    expect(moved.ok()).toBe(true);

    await page.getByRole("button", { name: "Confirm" }).click(); // the real accept
    await expect(
      page.getByText(
        "Your plan changed while you were choosing. Please look for Plan B again.",
      ),
    ).toBeVisible();
    const after = await activitiesOfTrip(token);
    // The helper's day comes back as a Date: compare its date part.
    const dayOf = (day: unknown) =>
      new Date(String(day)).toISOString().slice(0, 10);
    expect(after.map((a) => [a.name, dayOf(a.day), a.is_plan_b])).toEqual([
      ["Zoo", dayFromToday(1), false],
    ]);

    // The next search reloads the plan before it asks for options.
    const order: string[] = [];
    page.on("request", (r) => {
      if (/\/api\/v1\/trips\/[^/?]+$/.test(r.url()) && r.method() === "GET")
        order.push("trip");
      if (PLAN_B_API.test(r.url())) order.push("plan-b");
    });
    await page.getByRole("button", { name: "Show other options" }).click();
    await expect(card(page, "Museum C")).toBeVisible();
    expect(order).toEqual(["trip", "plan-b"]);
  });
});

test.describe("a choice refused because an edit moved the trip dates (B-46)", () => {
  test("the trip now starts tomorrow: Confirm is refused with the NEW trip days, and the day reloads", async ({
    page,
    request,
  }) => {
    await freezeClock(page, "10:00");
    await mockWeather(page);
    const token = await createTrip(request, 0, 2, [
      { day: today(), name: "Zoo", time: "15:00", type: "outdoor" },
    ]);
    const set = await seedPlanBRequest(token, ["Museum A"], {
      affectedName: "Zoo",
    });
    await mockPlanB(page, [set]);
    await open(page, token);
    await startRainWithSkip(page);
    await chooseButtons(page).first().click();

    // Meanwhile the partner moves the start to tomorrow (allowed: the trip hasn't started).
    const current = await (await request.get(`/api/v1/trips/${token}`)).json();
    const moved = await request.patch(
      `/api/v1/trips/${token}?today=${today()}`,
      {
        data: {
          ...current.trip,
          startDate: dayFromToday(1),
          activities: current.trip.activities.filter(
            (a: { day: string }) => a.day !== today(),
          ),
        },
      },
    );
    expect(moved.ok()).toBe(true);

    await page.getByRole("button", { name: "Confirm" }).click();
    // The refusal reloads the trip and hands it to the day view: today is no longer a trip day, so
    // the page says when the trip starts now (the new date), and no message with the old dates.
    await expect(
      page.getByText(`Your trip starts on ${dayAndMonth(dayFromToday(1))}`),
    ).toBeVisible();
    await expect(page.getByText(/Plan B works on your trip days/)).toHaveCount(
      0,
    );
    expect(await activitiesOfTrip(token)).toEqual([]);
  });
});

test.describe("two activities with the same name and time (B-31)", () => {
  test("'Plan B for rain' on the Botanical Garden walk sends that walk's id, and the confirmation names its place", async ({
    page,
    request,
  }) => {
    await freezeClock(page, "08:00");
    await mockWeather(page, [{ name: "Morning walk", time: "10:00" }]);
    const token = await createTrip(request, -1, 2, [
      {
        day: today(),
        name: "Morning walk",
        time: "10:00",
        type: "outdoor",
        placeName: "Riverside Park",
      },
      {
        day: today(),
        name: "Morning walk",
        time: "10:00",
        type: "outdoor",
        placeName: "Botanical Garden",
      },
    ]);
    const trip = (await (await request.get(`/api/v1/trips/${token}`)).json())
      .trip;
    type Row = { id: string; place?: { name: string } };
    const garden = (trip.activities as Row[]).find(
      (a) => a.place?.name === "Botanical Garden",
    )!;
    const set = await seedPlanBRequest(token, ["Museum A"]);
    const mock = await mockPlanB(page, [{ ...set, affectedActivity: garden }]);

    await page.goto(dayUrl(token));
    await page
      .getByRole("listitem")
      .filter({ hasText: "Botanical Garden" })
      .getByRole("button", { name: "Plan B for rain" })
      .click();

    await expect(chooseButtons(page).first()).toBeVisible();
    expect(mock.bodies()[0]).toMatchObject({
      affectedActivity: { id: garden.id, name: "Morning walk", time: "10:00" },
    });
    await chooseButtons(page).first().click();
    await expect(
      page.getByText("This replaces Morning walk (10:00, Botanical Garden)."),
    ).toBeVisible();
  });
});
