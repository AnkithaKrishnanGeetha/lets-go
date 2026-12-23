import { expect, test } from "./support/test";

const TAB_BAR = 'nav[aria-label="Trip"]';

test("the landing page's Start a trip button opens the Create trip form", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(TAB_BAR)).toHaveCount(0);
  await page.getByRole("link", { name: "Start a trip" }).click();
  await expect(page).toHaveURL(/\/trips\/new$/);
  await expect(
    page.getByRole("heading", { name: "Create your trip" }),
  ).toBeVisible();
});

test("/trips/new has no tab bar and never asks the API for a trip called 'new' (F18)", async ({
  page,
}) => {
  const tripRequests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/api/v1/trips/new")) {
      tripRequests.push(request.url());
    }
  });
  await page.goto("/trips/new");
  await expect(
    page.getByRole("heading", { name: "Create your trip" }),
  ).toBeVisible();
  await expect(page.locator(TAB_BAR)).toHaveCount(0);
  expect(tripRequests).toEqual([]);
});

test("the destination search tells the user to wait when there were too many searches, and works again on retry (F5)", async ({
  page,
}) => {
  const placesApi = "**/api/v1/places/search**";
  const tooMany = "Too many searches. Please wait a moment and try again.";
  const heidelberg = {
    name: "Heidelberg",
    placeId: "p1",
    location: { lat: 49.4, lng: 8.69 },
  };

  // The server's real 429 answer (code rate_limited, Retry-After), without using up a real limit.
  await page.route(placesApi, (route) =>
    route.fulfill({
      status: 429,
      headers: { "Retry-After": "30" },
      json: { error: { code: "rate_limited", message: tooMany } },
    }),
  );
  await page.goto("/trips/new");
  const destination = page.getByRole("combobox", { name: "Destination" });
  await destination.fill("Heidelberg");

  // The message is shown (and announced), not the generic failure text.
  await expect(page.getByText(tooMany).first()).toBeVisible();
  await expect(page.getByText("We couldn't search for places")).toHaveCount(0);

  // Editing the text after the wait searches again (the box searches when the text changes) and the
  // suggestions appear.
  await page.unroute(placesApi);
  await page.route(placesApi, (route) =>
    route.fulfill({ status: 200, json: { places: [heidelberg] } }),
  );
  await destination.fill("Heidelber");
  await expect(page.getByRole("option", { name: "Heidelberg" })).toBeVisible();
  await expect(page.getByText(tooMany)).toHaveCount(0);
});
