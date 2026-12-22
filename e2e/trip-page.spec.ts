import { expect, test } from "./support/test";
import { tripWithToday } from "./support/trips";

const TAB_BAR = 'nav[aria-label="Trip"]';
// A well-formed token (43 characters) that no trip has.
const UNKNOWN_TOKEN = "abcdefghijklmnopqrstuvwxyz0123456789ABCDEFG";

test("an unknown token shows 'doesn't exist' and no tab bar", async ({
  page,
}) => {
  await page.goto(`/trips/${UNKNOWN_TOKEN}`);
  await expect(
    page.getByRole("heading", {
      name: "This trip doesn't exist or was deleted",
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Back to the start page" }),
  ).toBeVisible();
  await expect(page.locator(TAB_BAR)).toHaveCount(0);
});

test("a real trip link opens the trip with its tab bar", async ({
  page,
  request,
}) => {
  const token = await tripWithToday(request);
  await page.goto(`/trips/${token}`);
  await expect(page.getByRole("heading", { name: "Heidelberg" })).toBeVisible();
  await expect(page.locator(TAB_BAR)).toBeVisible();
});

test.describe("'Trip saved' dialog (?saved=1)", () => {
  test("opens only after the trip has loaded, closes with Escape and removes ?saved=1", async ({
    page,
    request,
  }) => {
    const token = await tripWithToday(request);
    // Hold the trip answer back, so "before it has loaded" can be seen.
    const tripApi = new RegExp(`/api/v1/trips/${token}$`);
    let release: () => void = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    let holding = false;
    await page.route(tripApi, async (route) => {
      holding = true;
      await held;
      await route.continue();
    });

    await page.goto(`/trips/${token}?saved=1`);
    await expect.poll(() => holding).toBe(true); // the answer really is being held back
    await expect(page.getByText("Loading your trip")).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);

    release();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("Your trip is saved");
    // The backdrop is light enough to see the page behind it (it was too dark at first).
    await expect(page.locator('[data-slot="dialog-overlay"]')).toHaveCSS(
      "background-color",
      /^(rgba\(0, 0, 0, 0\.35\)|oklab\(0 0 0 \/ 0\.35\))$/, // 35 % black, in either notation
    );
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(page).toHaveURL(new RegExp(`/trips/${token}$`));
  });

  test("'Go to my trip' closes it and Back does not bring it back", async ({
    page,
    request,
  }) => {
    const token = await tripWithToday(request);
    await page.goto("/");
    await page.goto(`/trips/${token}?saved=1`);
    await page.getByRole("button", { name: "Go to my trip" }).click();
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(page).toHaveURL(new RegExp(`/trips/${token}$`));
    // The dialog was removed with replace, not push: Back leaves the trip instead of reopening it.
    await page.goBack();
    await expect(page).toHaveURL(/localhost:\d+\/$/);
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  test("Copy link copies the owner link without ?saved=1 and says Copied", async ({
    page,
    request,
    context,
    baseURL,
  }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    const token = await tripWithToday(request);
    await page.goto(`/trips/${token}?saved=1`);
    await page.getByRole("button", { name: "Copy link" }).click();
    await expect(page.getByRole("button", { name: "Copied" })).toBeVisible();
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied).toBe(`${baseURL}/trips/${token}`);
  });
});

test.describe("when the network fails", () => {
  test("shows the error with 'Try again', and Try again loads the trip", async ({
    page,
    request,
  }) => {
    const token = await tripWithToday(request);
    const tripApi = new RegExp(`/api/v1/trips/${token}$`);
    await page.route(tripApi, (route) => route.abort("failed"));

    await page.goto(`/trips/${token}`);
    // (Next.js adds its own empty role="alert" route announcer, so pick ours by its text.)
    await expect(
      page
        .getByRole("alert")
        .filter({ hasText: "We couldn't reach the server" }),
    ).toBeVisible();
    await expect(page.locator(TAB_BAR)).toHaveCount(0);

    await page.unroute(tripApi);
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(
      page.getByRole("heading", { name: "Heidelberg" }),
    ).toBeVisible();
    await expect(page.locator(TAB_BAR)).toBeVisible();
  });

  test("a server error shows a clear message with 'Try again'", async ({
    page,
    request,
  }) => {
    const token = await tripWithToday(request);
    const tripApi = new RegExp(`/api/v1/trips/${token}$`);
    await page.route(tripApi, (route) =>
      route.fulfill({ status: 500, body: "oops" }),
    );

    await page.goto(`/trips/${token}`);
    await expect(
      page
        .getByRole("alert")
        .filter({ hasText: "Something went wrong. Please try again." }),
    ).toBeVisible();
    await expect(page.locator(TAB_BAR)).toHaveCount(0);

    await page.unroute(tripApi);
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(page.locator(TAB_BAR)).toBeVisible();
  });
});
