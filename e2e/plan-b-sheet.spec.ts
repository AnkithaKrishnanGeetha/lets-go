import type { Page, Request } from "@playwright/test";
import { expect, test } from "./support/test";
import {
  createTrip,
  dayFromToday,
  freezeClock,
  tripInTheFuture,
  tripInThePast,
} from "./support/trips";

// The Plan B pop-up (task 11d, REQ-2.1, 2.2, 2.3, 2.5). The Plan B API is mocked in the browser,
// so no Google call is made and every state can be shown. The accept flow is in plan-b-flow.spec.ts.

const PLAN_B_API = /\/api\/v1\/trips\/[^/]+\/plan-b$/;
const WEATHER_API = /\/api\/v1\/trips\/[^/]+\/weather/;
const PLACES_API = /\/api\/v1\/places\/search/;
const today = () => dayFromToday(0);
const dayUrl = (token: string) => `/trips/${token}/day/${today()}`;

let counter = 0;
const uuid = () =>
  `00000000-0000-4000-8000-${String(++counter).padStart(12, "0")}`;

function option(name: string, over: object = {}) {
  return {
    id: uuid(),
    placeId: `place-${name}`,
    name,
    category: "museum",
    location: { lat: 49.4, lng: 8.69 },
    travelMinutes: 12,
    openingHoursToday: { opensAt: "10:00", closesAt: "18:00" },
    weather: { temperatureC: 18, precipitationProbability: 20 },
    suitableFor: "Indoor · 12 min away",
    beforeTime: "22:00",
    checks: {
      open: "passed",
      reachable: "passed",
      groupFit: "passed",
      timeWindow: "passed",
    },
    ...over,
  };
}
/** A Plan B answer as the server sends it; `affectedActivity` is what the options replace (or null). */
const answer = (
  names: string[],
  refreshCount = 0,
  affectedActivity: Record<string, unknown> | null = null,
) => ({
  requestId: uuid(),
  affectedActivity,
  options: names.map((name) => option(name)),
  refreshCount,
});

/** Answers every Plan B call with the next entry of `responses` (the last one repeats). */
async function mockPlanB(
  page: Page,
  responses: Array<object | { status: number; body: object }>,
): Promise<{ bodies: () => Record<string, unknown>[] }> {
  const bodies: Record<string, unknown>[] = [];
  let index = 0;
  await page.route(PLAN_B_API, async (route) => {
    const request: Request = route.request();
    bodies.push(request.postDataJSON());
    const next = responses[Math.min(index++, responses.length - 1)];
    if ("status" in next) {
      return route.fulfill({
        status: next.status as number,
        json: (next as { body: object }).body,
      });
    }
    // Like the real server: when the request names an activity and the answer sets no target of its
    // own, the answer names that same activity (decision #46: the screen shows the server's target).
    const named = (request.postDataJSON() as { affectedActivity?: object })
      .affectedActivity;
    const json =
      named &&
      (next as { affectedActivity?: unknown }).affectedActivity === null
        ? {
            ...next,
            affectedActivity: {
              id: uuid(),
              type: "unknown",
              isPlanB: false,
              ...named,
            },
          }
        : next;
    return route.fulfill({ json });
  });
  return { bodies: () => bodies };
}

async function mockOthers(page: Page) {
  await page.route(WEATHER_API, (route) =>
    route.fulfill({
      json: { status: "available", hourly: [], rainLikely: [] },
    }),
  );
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
}

const error = (code: string, message: string) => ({
  error: { code, message },
});

async function openSheet(page: Page, token: string) {
  await page.goto(dayUrl(token));
  await page.getByRole("button", { name: "Change of plan?" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
}

/** Taps a reason, then skips the location step (the trip destination is used). */
async function startPlanB(page: Page, reason = "Rain") {
  await page.getByRole("button", { name: reason, exact: true }).click();
  await page.getByRole("button", { name: /^Skip, use / }).click();
}

test.describe("Plan B button (REQ-2.1)", () => {
  test("before the trip: disabled with the dates message; after the trip: not shown on its days", async ({
    page,
    request,
  }) => {
    await mockOthers(page);
    const future = await tripInTheFuture(request);
    await page.goto(`/trips/${future}`);
    await page.locator("a[href*='/day/']").first().click();
    await expect(
      page.getByRole("button", { name: "Change of plan?" }),
    ).toBeDisabled();
    await expect(
      page.getByText(/Plan B works on your trip days/),
    ).toBeVisible();
    const past = await tripInThePast(request);
    await page.goto(`/trips/${past}`);
    await page.locator("a[href*='/day/']").first().click();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Change of plan?" }),
    ).toHaveCount(0);
  });

  test("during the trip: yesterday has no button, tomorrow is disabled with 'works on the day itself', today is enabled (REQ-3.1)", async ({
    page,
    request,
  }) => {
    await mockOthers(page);
    const token = await createTrip(request, -1, 2);
    const button = page.getByRole("button", { name: "Change of plan?" });
    await page.goto(`/trips/${token}/day/${dayFromToday(-1)}`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(button).toHaveCount(0);
    await page.goto(`/trips/${token}/day/${dayFromToday(1)}`);
    await expect(button).toBeDisabled();
    await expect(
      page.getByText(
        "Plan B works on the day itself. To change this day's plans, edit your trip.",
      ),
    ).toBeVisible();
    await page.goto(dayUrl(token));
    await expect(button).toBeEnabled();
  });

  test("is enabled on a trip day", async ({ page, request }) => {
    await mockOthers(page);
    const token = await createTrip(request, -1, 2);
    await page.goto(dayUrl(token));
    await expect(
      page.getByRole("button", { name: "Change of plan?" }),
    ).toBeEnabled();
  });
});

test.describe("Plan B pop-up (REQ-2.1, 2.2)", () => {
  test("opens and closes with X and Escape; shows five reasons and Next up", async ({
    page,
    request,
  }) => {
    await mockOthers(page);
    await freezeClock(page);
    const token = await createTrip(request, -1, 2, [
      { day: today(), name: "Late dinner", time: "23:30" },
    ]);
    await openSheet(page, token);
    for (const name of ["Rain", "Tired", "Bored", "Sick", "Traffic"]) {
      await expect(
        page.getByRole("button", { name, exact: true }),
      ).toBeVisible();
    }
    await expect(page.getByText("Next up: Late dinner, 23:30")).toBeVisible();
    // The pop-up has no title and no intro line: the reasons start it (owner request, 23 Dec 2026).
    await expect(page.getByText("Tap a reason and we'll find")).toHaveCount(0);
    const trigger = page.getByRole("button", { name: "Change of plan?" });
    await page.getByRole("button", { name: "Close" }).click();
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(trigger).toBeFocused(); // B-23
    await trigger.click();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test("a reason sends one request with the right body; tapping Skip twice still sends one", async ({
    page,
    request,
  }) => {
    await mockOthers(page);
    const mock = await mockPlanB(page, [answer(["A", "B", "C"])]);
    const token = await createTrip(request, -1, 2);
    await openSheet(page, token);
    await page.getByRole("button", { name: "Rain", exact: true }).click();
    // Two taps in the same instant (the second lands on the same button before the screen changes).
    await page
      .getByRole("button", { name: /^Skip, use / })
      .evaluate((button: HTMLElement) => {
        button.click();
        button.click();
      });
    await expect(page.getByText("Ideas for now")).toBeVisible();
    expect(mock.bodies()).toHaveLength(1);
    expect(mock.bodies()[0]).toMatchObject({
      disruption: { type: "rain" },
      location: { lat: 49.4, lng: 8.69 },
      now: { day: today() },
    });
  });

  test("a reason tapped twice sends one request when the location is already known", async ({
    page,
    request,
  }) => {
    await mockOthers(page);
    const mock = await mockPlanB(page, [
      answer(["A", "B"]),
      answer(["C", "D"]),
    ]);
    const token = await createTrip(request, -1, 2);
    await openSheet(page, token);
    await startPlanB(page);
    await expect(page.getByText("Ideas for now")).toBeVisible();
    await page.getByRole("button", { name: "Change reason" }).click();
    // The place is remembered for the session, so a reason now starts Plan B at once.
    await page
      .getByRole("button", { name: "Tired", exact: true })
      .evaluate((button: HTMLElement) => {
        button.click();
        button.click();
      });
    await expect(page.getByText("C", { exact: false }).first()).toBeVisible();
    expect(mock.bodies()).toHaveLength(2);
    expect(mock.bodies()[1]).toMatchObject({ disruption: { type: "tired" } });
  });

  test("the request names the activity shown as Next up", async ({
    page,
    request,
  }) => {
    await mockOthers(page);
    await freezeClock(page);
    const mock = await mockPlanB(page, [answer(["A", "B"])]);
    const token = await createTrip(request, -1, 2, [
      { day: today(), name: "Late dinner", time: "23:30" },
    ]);
    await openSheet(page, token);
    await expect(page.getByText("Next up: Late dinner, 23:30")).toBeVisible();
    await startPlanB(page);
    await expect(page.getByText("Instead of: Late dinner")).toBeVisible();
    expect(mock.bodies()[0]).toMatchObject({
      affectedActivity: { name: "Late dinner", time: "23:30" },
    });
  });

  test("typed text plus a reason sends both; empty free text sends nothing", async ({
    page,
    request,
  }) => {
    await mockOthers(page);
    const mock = await mockPlanB(page, [answer(["A", "B"])]);
    const token = await createTrip(request, -1, 2);
    await openSheet(page, token);
    await page.getByRole("button", { name: "Find Plan B" }).click();
    await expect(
      page.getByText("Choose a reason or describe what happened"),
    ).toBeVisible();
    expect(mock.bodies()).toHaveLength(0);
    await page.getByLabel("Or tell us what happened").fill("kids are cold");
    await page.getByRole("button", { name: "Tired", exact: true }).click();
    await page.getByRole("button", { name: /^Skip, use / }).click();
    await expect(page.getByText("Ideas for now")).toBeVisible();
    expect(mock.bodies()[0]).toMatchObject({
      disruption: { type: "tired", text: "kids are cold" },
    });
  });

  test("the free-text box stops at 300 characters", async ({
    page,
    request,
  }) => {
    await mockOthers(page);
    const token = await createTrip(request, -1, 2);
    await openSheet(page, token);
    await page.getByLabel("Or tell us what happened").fill("x".repeat(320));
    await expect(page.getByText("300/300")).toBeVisible();
  });
});

test.describe("location step (REQ-2.1, decision 24)", () => {
  test("shows who gets the location; skipping uses the trip destination", async ({
    page,
    request,
  }) => {
    await mockOthers(page);
    const mock = await mockPlanB(page, [answer(["A", "B"])]);
    const token = await createTrip(request, -1, 2);
    await openSheet(page, token);
    await page.getByRole("button", { name: "Bored", exact: true }).click();
    await expect(page.getByText("Where are you?")).toBeVisible();
    await expect(page.getByText(/sent to Google/)).toBeVisible();
    await expect(page.getByText(/weather provider/)).toBeVisible();
    await page.getByRole("button", { name: "Skip, use Heidelberg" }).click();
    await expect(page.getByText("Ideas for now")).toBeVisible();
    expect(mock.bodies()[0].location).toEqual({ lat: 49.4, lng: 8.69 });
  });

  test("uses the device position at once when the browser already allows it (B-27)", async ({
    browser,
    request,
  }) => {
    const context = await browser.newContext({
      geolocation: { latitude: 49.41, longitude: 8.7 },
      permissions: ["geolocation"],
    });
    const page = await context.newPage();
    await mockOthers(page);
    const mock = await mockPlanB(page, [answer(["A", "B"])]);
    const token = await createTrip(request, -1, 2);
    await openSheet(page, token);
    await page.getByRole("button", { name: "Rain", exact: true }).click();
    await expect(page.getByText("Ideas for now")).toBeVisible();
    await expect(page.getByText("Where are you?")).toHaveCount(0);
    expect(mock.bodies()[0].location).toEqual({ lat: 49.41, lng: 8.7 });
    await context.close();
  });

  test("denied: shows the message and the place box; a picked place is sent", async ({
    page,
    request,
  }) => {
    await mockOthers(page);
    await page.addInitScript(() => {
      navigator.geolocation.getCurrentPosition = (_ok, fail) =>
        fail?.({ code: 1 } as GeolocationPositionError);
    });
    const mock = await mockPlanB(page, [answer(["A", "B"])]);
    const token = await createTrip(request, -1, 2);
    await openSheet(page, token);
    await page.getByRole("button", { name: "Rain", exact: true }).click();
    await page.getByRole("button", { name: "Use my location" }).click();
    await expect(
      page.getByText("We couldn't get your location. Enter a place instead."),
    ).toBeVisible();
    await page.getByRole("combobox").fill("Heidelberg Hbf");
    await page.getByRole("option", { name: /Heidelberg Hbf/ }).click();
    await expect(page.getByText("Ideas for now")).toBeVisible();
    expect(mock.bodies()[0].location).toEqual({ lat: 49.403, lng: 8.675 });
  });
});

test.describe("option cards (REQ-2.3)", () => {
  test("show the facts, badges, notes and an enabled Choose this; cards stack or sit in a row", async ({
    page,
    request,
  }, testInfo) => {
    await mockOthers(page);
    await freezeClock(page);
    await mockPlanB(page, [
      {
        requestId: uuid(),
        affectedActivity: null,
        options: [
          option("Museum A", {
            alreadyPlanned: { day: dayFromToday(1), time: "11:00" },
          }),
          option("Museum B", {
            openingHoursToday: null,
            checks: {
              open: "unknown",
              reachable: "passed",
              groupFit: "passed",
              timeWindow: "passed",
            },
          }),
          option("Museum C"),
        ],
        refreshCount: 0,
      },
    ]);
    const token = await createTrip(request, -1, 2, [
      { day: today(), name: "Late dinner", time: "23:30" },
    ]);
    await openSheet(page, token);
    await startPlanB(page);
    await expect(page.getByText("Instead of: Late dinner")).toBeVisible();
    await expect(page.getByText("12 min walk").first()).toBeVisible();
    await expect(
      page.getByText("Public transport is not included yet."),
    ).toBeVisible();
    await expect(page.getByText(/^Already planned: /)).toBeVisible();
    await expect(
      page.getByText("Opening hours unknown. Please check before you go."),
    ).toBeVisible();
    await expect(page.getByText("Choosing comes next.")).toHaveCount(0);
    const buttons = page.getByRole("button", { name: "Choose this" });
    await expect(buttons).toHaveCount(3);
    await expect(buttons.first()).toBeEnabled();
    const boxes = await page
      .getByRole("heading", { level: 3, name: /^Museum/ })
      .evaluateAll((nodes) =>
        nodes.map((node) => node.getBoundingClientRect()),
      );
    if (testInfo.project.name === "laptop") {
      expect(Math.abs(boxes[0].y - boxes[1].y)).toBeLessThan(8);
    } else {
      expect(boxes[1].y).toBeGreaterThan(boxes[0].y + 40);
    }
    const box = await buttons.first().boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(44);
  });

  test("an empty day says 'Ideas for now'; one option and no options have their own messages", async ({
    page,
    request,
  }) => {
    await mockOthers(page);
    await mockPlanB(page, [answer(["Only one"]), answer([])]);
    const token = await createTrip(request, -1, 2);
    await openSheet(page, token);
    await startPlanB(page);
    await expect(page.getByText("Ideas for now")).toBeVisible();
    await expect(
      page.getByText("Only a few options fit right now"),
    ).toBeVisible();
    await page.getByRole("button", { name: "Change reason" }).click();
    await page.getByRole("button", { name: "Rain", exact: true }).click();
    await expect(
      page.getByText("No suitable places found nearby"),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Show other options" }),
    ).toHaveCount(0);
  });
});

test.describe("Show other options and earlier sets (REQ-2.5)", () => {
  test("refreshes with the newest request ID, steps back and forth, then says that's all", async ({
    page,
    request,
  }) => {
    await mockOthers(page);
    const sets = [
      answer(["Set1 A", "Set1 B"], 0),
      answer(["Set2 A", "Set2 B"], 1),
      answer(["Set3 A", "Set3 B"], 2),
      answer(["Set4 A", "Set4 B"], 3),
    ];
    const mock = await mockPlanB(page, sets);
    const token = await createTrip(request, -1, 2);
    await openSheet(page, token);
    await startPlanB(page);
    await expect(page.getByText("Set1 A")).toBeVisible();
    await page.getByRole("button", { name: "Show other options" }).click();
    await expect(page.getByText("Set2 A")).toBeVisible();
    expect(mock.bodies()[1].refreshOfRequestId).toBe(sets[0].requestId);
    await page.getByRole("button", { name: "Earlier options" }).click();
    await expect(page.getByText("Set1 A")).toBeVisible();
    await page.getByRole("button", { name: "Back to newer options" }).click();
    await expect(page.getByText("Set2 A")).toBeVisible();
    await page.getByRole("button", { name: "Show other options" }).click();
    await expect(page.getByText("Set3 A")).toBeVisible();
    expect(mock.bodies()[2].refreshOfRequestId).toBe(sets[1].requestId);
    await page.getByRole("button", { name: "Show other options" }).click();
    await expect(page.getByText("Set4 A")).toBeVisible();
    await page.getByRole("button", { name: "Show other options" }).click();
    await expect(
      page.getByText(
        "That's all we found nearby. Try a different reason or location.",
      ),
    ).toBeVisible();
    expect(mock.bodies()).toHaveLength(4); // no 5th request
    await page.getByRole("button", { name: "Change location" }).click();
    await expect(page.getByText(/sent to Google/)).toBeVisible();
  });
});

test.describe("after 'that's all' and a late location answer", () => {
  test("a refresh that finds nothing keeps the first options reachable", async ({
    page,
    request,
  }) => {
    await mockOthers(page);
    await mockPlanB(page, [
      answer(["Only set A", "Only set B"]),
      answer([], 1),
    ]);
    const token = await createTrip(request, -1, 2);
    await openSheet(page, token);
    await startPlanB(page);
    await expect(page.getByText("Only set A")).toBeVisible();
    await page.getByRole("button", { name: "Show other options" }).click();
    await expect(page.getByText("That's all we found nearby.")).toBeVisible();
    await page.getByRole("button", { name: "Back to my options" }).click();
    await expect(page.getByText("Only set A")).toBeVisible();
  });

  test("a device position that arrives after Skip does not start a second request", async ({
    page,
    request,
  }) => {
    await mockOthers(page);
    // The browser prompt stays open: the answer is delivered by hand later.
    await page.addInitScript(() => {
      navigator.geolocation.getCurrentPosition = (ok) => {
        (window as unknown as { answerLocation: () => void }).answerLocation =
          () =>
            ok({
              coords: { latitude: 49.41, longitude: 8.7 },
            } as GeolocationPosition);
      };
    });
    const mock = await mockPlanB(page, [answer(["A", "B"])]);
    const token = await createTrip(request, -1, 2);
    await openSheet(page, token);
    await page.getByRole("button", { name: "Rain", exact: true }).click();
    await page.getByRole("button", { name: "Use my location" }).click();
    // While the phone has not answered, the button shows that it is working and cannot be tapped again.
    await expect(
      page.getByRole("button", { name: "Finding your location…" }),
    ).toBeDisabled();
    await page.getByRole("button", { name: "Skip, use Heidelberg" }).click();
    await expect(page.getByText("Ideas for now")).toBeVisible();
    await page.evaluate(() =>
      (window as unknown as { answerLocation: () => void }).answerLocation(),
    );
    await page.waitForTimeout(500);
    expect(mock.bodies()).toHaveLength(1);
    expect(mock.bodies()[0].location).toEqual({ lat: 49.4, lng: 8.69 });
    await expect(page.getByText("Ideas for now")).toBeVisible();
  });
});

test.describe("more states", () => {
  test("a visit earlier today reads 'You were here today at [time]'", async ({
    page,
    request,
  }) => {
    await mockOthers(page);
    await freezeClock(page, "12:00");
    await mockPlanB(page, [
      {
        requestId: uuid(),
        affectedActivity: null,
        options: [
          option("Visited", {
            alreadyPlanned: { day: today(), time: "00:00" },
          }),
          option("Later plan", {
            alreadyPlanned: { day: today(), time: "23:59" },
          }),
        ],
        refreshCount: 0,
      },
    ]);
    const token = await createTrip(request, -1, 2);
    await openSheet(page, token);
    await startPlanB(page);
    await expect(page.getByText("You were here today at 00:00")).toBeVisible();
    await expect(
      page.getByText("Already planned today at 23:59"),
    ).toBeVisible();
  });

  test("a failed refresh keeps the cards and offers Try again", async ({
    page,
    request,
  }) => {
    await mockOthers(page);
    const mock = await mockPlanB(page, [
      answer(["First A", "First B"]),
      { status: 500, body: error("server_error", "Something went wrong.") },
      answer(["Second A", "Second B"], 1),
    ]);
    const token = await createTrip(request, -1, 2);
    await openSheet(page, token);
    await startPlanB(page);
    await page.getByRole("button", { name: "Show other options" }).click();
    await expect(page.getByText("Something went wrong.")).toBeVisible();
    await expect(page.getByText("First A")).toBeVisible();
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(page.getByText("Second A")).toBeVisible();
    expect(mock.bodies()).toHaveLength(3);
  });

  test("the server refusing a day outside the trip shows the trip dates", async ({
    page,
    request,
  }) => {
    await mockOthers(page);
    await mockPlanB(page, [
      {
        status: 400,
        body: error("outside_trip_dates", "Plan B works on trip days only."),
      },
    ]);
    const token = await createTrip(request, -1, 2);
    await openSheet(page, token);
    await startPlanB(page);
    await expect(
      page.getByText(
        /Plan B works on your trip days \(.+\)\. To change your dates/,
      ),
    ).toBeVisible();
  });
});

test.describe("errors (REQ-2.3)", () => {
  test("a server error shows Try again, which repeats the call", async ({
    page,
    request,
  }) => {
    await mockOthers(page);
    const mock = await mockPlanB(page, [
      { status: 500, body: error("server_error", "Something went wrong.") },
      answer(["A", "B"]),
    ]);
    const token = await createTrip(request, -1, 2);
    await openSheet(page, token);
    await startPlanB(page);
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(page.getByText("Ideas for now")).toBeVisible();
    expect(mock.bodies()).toHaveLength(2);
  });

  test("offline shows the offline message", async ({ page, request }) => {
    await mockOthers(page);
    await page.route(PLAN_B_API, (route) =>
      route.abort("internetdisconnected"),
    );
    const token = await createTrip(request, -1, 2);
    await openSheet(page, token);
    await startPlanB(page);
    await expect(page.getByText(/You're offline/)).toBeVisible();
  });

  test("a rate limit shows its message only and 'Show other options' stays usable", async ({
    page,
    request,
  }) => {
    await mockOthers(page);
    await mockPlanB(page, [
      answer(["A", "B"]),
      {
        status: 429,
        body: error("rate_limited", "Please wait a few minutes."),
      },
    ]);
    const token = await createTrip(request, -1, 2);
    await openSheet(page, token);
    await startPlanB(page);
    await page.getByRole("button", { name: "Show other options" }).click();
    await expect(page.getByText("Please wait a few minutes.")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Show other options" }),
    ).toBeEnabled();
  });

  test("a 404 while the trip exists says Plan B isn't available yet", async ({
    page,
    request,
  }) => {
    await mockOthers(page);
    await mockPlanB(page, [
      { status: 404, body: error("not_found", "Not found.") },
    ]);
    const token = await createTrip(request, -1, 2);
    await openSheet(page, token);
    await startPlanB(page);
    await expect(page.getByText("Plan B isn't available yet.")).toBeVisible();
  });
});
