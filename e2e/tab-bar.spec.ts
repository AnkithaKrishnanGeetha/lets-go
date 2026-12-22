import { expect, test } from "./support/test";
import {
  dayAndMonth,
  dayFromToday,
  tripInTheFuture,
  tripInThePast,
  tripWithToday,
} from "./support/trips";

const TAB_BAR = 'nav[aria-label="Trip"]';

test.describe("tab bar (REQ-1.7)", () => {
  test("has Today, Trip, Share and Settings, and Trip is highlighted on the overview", async ({
    page,
    request,
  }) => {
    const token = await tripWithToday(request);
    await page.goto(`/trips/${token}`);
    const nav = page.locator(TAB_BAR);
    await expect(nav).toBeVisible();
    for (const name of ["Today", "Trip", "Share", "Settings"]) {
      await expect(nav.getByText(name, { exact: true })).toBeVisible();
    }
    await expect(nav.locator('[aria-current="page"]')).toHaveText("Trip");
  });

  test("sits under the header on a laptop and fixed at the bottom on a phone", async ({
    page,
    request,
  }, testInfo) => {
    const token = await tripWithToday(request);
    await page.goto(`/trips/${token}`);
    const nav = page.locator(TAB_BAR);
    await expect(nav).toBeVisible();
    const box = await nav.boundingBox();
    const viewport = page.viewportSize();
    expect(box).not.toBeNull();
    if (testInfo.project.name === "phone") {
      await expect(nav).toHaveCSS("position", "fixed");
      expect(box!.y + box!.height).toBeCloseTo(viewport!.height, 0);
    } else {
      await expect(nav).toHaveCSS("position", "relative");
      const header = await page.locator("header").boundingBox();
      expect(box!.y).toBeGreaterThanOrEqual(header!.y + header!.height - 1);
    }
  });

  test("every tab can really be clicked (nothing covers the bar) and is at least 44 px high", async ({
    page,
    request,
  }) => {
    const token = await tripWithToday(request);
    await page.goto(`/trips/${token}`);
    const nav = page.locator(TAB_BAR);
    for (const name of ["Share", "Settings", "Trip"]) {
      // Playwright's click fails when another element would receive it.
      await nav.getByRole("link", { name }).click();
    }
    for (const link of await nav.getByRole("link").all()) {
      expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
  });

  test("Today links to today's day when today is in the trip", async ({
    page,
    request,
  }) => {
    const token = await tripWithToday(request);
    await page.goto(`/trips/${token}`);
    await expect(
      page.locator(TAB_BAR).getByRole("link", { name: "Today" }),
    ).toHaveAttribute("href", `/trips/${token}/day/${dayFromToday(0)}`);
    await expect(page.getByText(/Your trip (starts|has ended)/)).toHaveCount(0);
  });

  test("Today is greyed out before the trip, with a hint, and cannot be used", async ({
    page,
    request,
  }) => {
    const token = await tripInTheFuture(request);
    await page.goto(`/trips/${token}`);
    const nav = page.locator(TAB_BAR);
    await expect(nav.locator('[aria-disabled="true"]')).toHaveText("Today");
    await expect(nav.locator('a[href*="/day/"]')).toHaveCount(0);
    await expect(
      nav.getByText(`Your trip starts on ${dayAndMonth(dayFromToday(21))}`),
    ).toBeVisible();
    await expect(nav.locator('[aria-disabled="true"]')).toHaveCSS(
      "cursor",
      "not-allowed",
    );
    // The hint is readable: at least 14 px and full white (it was tiny and faded at first).
    const hint = nav.locator("#today-hint");
    await expect(hint).toHaveCSS("color", "rgb(255, 255, 255)");
    expect(
      await hint.evaluate((el) => parseFloat(getComputedStyle(el).fontSize)),
    ).toBeGreaterThanOrEqual(14);
    // Big enough to touch, like the other tabs.
    const disabledBox = await nav
      .locator('[aria-disabled="true"]')
      .boundingBox();
    expect(disabledBox!.height).toBeGreaterThanOrEqual(44);
    // Clicking it does nothing: wait a moment, so a late navigation would still be caught.
    const url = page.url();
    await nav.locator('[aria-disabled="true"]').click({ force: true });
    await page.waitForTimeout(500);
    expect(page.url()).toBe(url);
  });

  test("Today is greyed out after the trip, with a hint", async ({
    page,
    request,
  }) => {
    const token = await tripInThePast(request);
    await page.goto(`/trips/${token}`);
    const nav = page.locator(TAB_BAR);
    await expect(nav.locator('[aria-disabled="true"]')).toHaveText("Today");
    await expect(nav.getByText("Your trip has ended")).toBeVisible();
  });

  test("each tab has its own background photo", async ({ page, request }) => {
    const token = await tripWithToday(request);
    const nav = page.locator(TAB_BAR);
    await page.goto(`/trips/${token}`);
    await expect(page.locator('img[src*="scenery-trip"]')).toBeAttached();
    await nav.getByRole("link", { name: "Share" }).click();
    await expect(page.locator('img[src*="scenery-share"]')).toBeAttached();
    await expect(page.locator('img[src*="scenery-trip"]')).toHaveCount(0);
    await nav.getByRole("link", { name: "Settings" }).click();
    await expect(page.locator('img[src*="scenery-settings"]')).toBeAttached();
    await expect(page.locator('img[src*="scenery-share"]')).toHaveCount(0);
  });

  test("Share and Settings open their own development stub, with their tab highlighted", async ({
    page,
    request,
  }) => {
    const token = await tripWithToday(request);
    await page.goto(`/trips/${token}`);
    const nav = page.locator(TAB_BAR);
    for (const name of ["Share", "Settings"]) {
      await nav.getByRole("link", { name }).click();
      await expect(page).toHaveURL(
        new RegExp(`/trips/${token}/${name.toLowerCase()}$`),
      );
      await expect(page.getByRole("heading", { name })).toBeVisible();
      await expect(page.getByText("Development stub")).toBeVisible();
      await expect(nav.locator('[aria-current="page"]')).toHaveText(name);
    }
  });

  for (const [label, create] of [
    ["without the hint", tripWithToday],
    ["with the hint", tripInTheFuture],
  ] as const) {
    test(`on a phone the footer stays fully visible above the bar (${label})`, async ({
      page,
      request,
    }, testInfo) => {
      test.skip(
        testInfo.project.name !== "phone",
        "the bar is fixed on phones only",
      );
      const token = await create(request);
      await page.goto(`/trips/${token}`);
      await expect(page.locator(TAB_BAR)).toBeVisible();
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      const footer = (await page.locator("footer").boundingBox())!;
      const nav = (await page.locator(TAB_BAR).boundingBox())!;
      expect(footer.y + footer.height).toBeLessThanOrEqual(nav.y + 1);
      // The strip under the footer has the footer's colour (a white strip showed there at first).
      const colourOf = (selector: string) =>
        page
          .locator(selector)
          .evaluate((el) => getComputedStyle(el).backgroundColor);
      expect(await colourOf("body")).toBe(await colourOf("footer"));
    });
  }
});
