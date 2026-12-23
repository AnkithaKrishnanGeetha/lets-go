import type { APIRequestContext, Page } from "@playwright/test";
import { E2E_PLACE_ID } from "./localDatabase";

/** A date as YYYY-MM-DD, `offset` days from today, in this computer's time zone (the browser's too). */
export function dayFromToday(offset: number): string {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

/** "2026-02-10" as the app writes it in the "Your trip starts on" hint: "10 February". */
export function dayAndMonth(isoDate: string): string {
  return new Date(`${isoDate}T12:00:00`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
  });
}

/** An activity for a test trip; `day` is a full YYYY-MM-DD date; use `dayFromToday(n)`. */
export type TestActivity = {
  day: string;
  name: string;
  time?: string;
  isPlanB?: boolean;
  type?: "indoor" | "outdoor";
  /** The name of the place; the helper adds an id and coordinates. */
  placeName?: string;
};

/** Saves a trip through the API (not the form) and returns its owner token. */
export async function createTrip(
  request: APIRequestContext,
  startOffset: number,
  endOffset: number,
  activities: TestActivity[] = [],
): Promise<string> {
  const response = await request.post("/api/v1/trips", {
    data: {
      destination: {
        name: "Heidelberg",
        placeId: E2E_PLACE_ID,
        location: { lat: 49.4, lng: 8.69 },
      },
      startDate: dayFromToday(startOffset),
      endDate: dayFromToday(endOffset),
      group: { adults: 2, childrenAges: [6] },
      activities: activities.map(({ placeName, ...activity }) => ({
        ...activity,
        ...(placeName && {
          place: {
            name: placeName,
            placeId: E2E_PLACE_ID,
            location: { lat: 49.4, lng: 8.69 },
          },
        }),
      })),
    },
  });
  if (!response.ok()) {
    throw new Error(`Could not create the test trip: ${response.status()}`);
  }
  return (await response.json()).ownerToken as string;
}

/** A trip that includes today (yesterday to the day after tomorrow). */
export const tripWithToday = (request: APIRequestContext) =>
  createTrip(request, -1, 2);
/** A trip that starts in 3 weeks. */
export const tripInTheFuture = (request: APIRequestContext) =>
  createTrip(request, 21, 23);
/** A trip that ended last week. */
export const tripInThePast = (request: APIRequestContext) =>
  createTrip(request, -10, -8);

/**
 * Fixes the browser's clock to today at `time` ("HH:mm", local), so tests that depend on the time
 * of day ("Next up", "already planned" wording) give the same answer at any hour (B-24). Timers
 * still run normally. Call it before `page.goto`.
 */
export async function freezeClock(page: Page, time = "10:00"): Promise<void> {
  await page.clock.setFixedTime(new Date(`${dayFromToday(0)}T${time}:00`));
}
