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
