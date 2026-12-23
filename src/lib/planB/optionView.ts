import type { Transport } from "@/shared/common";
import type { PlanBOption } from "@/shared/planBApi";
import { formatDayMonth } from "@/lib/tripTabs";

export const HOURS_UNKNOWN_TEXT =
  "Opening hours unknown. Please check before you go.";
export const WALKING_NOTE =
  "Travel times are walking times. Public transport is not included yet.";

export type OptionCardView = {
  name: string;
  category: string;
  travel: string;
  /** Which icon the travel line gets. */
  travelMode: "walk" | "drive";
  hours: string;
  hoursUnknown: boolean;
  weather: string;
  /** A rain chance of 50 % or more shows a rain cloud instead of the sun. */
  rainy: boolean;
  hint: string;
  /** Only the checks that passed; a failed or unknown check gets no badge. */
  badges: string[];
  alreadyPlanned: string | null;
};

/** "12 min walk" for Walking and public transport (decision 23), "12 min drive" for Car. */
export function travelText(minutes: number, transport: Transport): string {
  const rounded = Math.round(minutes);
  return `${rounded} min ${transport === "car" ? "drive" : "walk"}`;
}

/** The note under the cards; only for the walking times shown instead of public transport. */
export function travelNote(transport: Transport): string | null {
  return transport === "walking_public_transport" ? WALKING_NOTE : null;
}

function alreadyPlannedText(
  planned: NonNullable<PlanBOption["alreadyPlanned"]>,
  today: string,
  nowTime: string,
): string {
  const at = planned.time ? ` at ${planned.time}` : "";
  if (planned.day === today) {
    // An activity today that is already over is a visit, not a plan (REQ-2.3, decision 40).
    return planned.time && planned.time < nowTime
      ? `You were here today${at}`
      : `Already planned today${at}`;
  }
  if (planned.day < today)
    return `You were here on ${formatDayMonth(planned.day)}`;
  return `Already planned: ${formatDayMonth(planned.day)}${at}`;
}

/** Everything a card writes in words (REQ-2.3), so the component only lays it out. */
export function optionCardView(
  option: PlanBOption,
  context: { transport: Transport; today: string; nowTime: string },
): OptionCardView {
  const badges: string[] = [];
  if (option.checks.open === "passed") badges.push("Open");
  if (option.checks.reachable === "passed") badges.push("Reachable");
  if (option.checks.groupFit === "passed") badges.push("Fits your group");
  if (option.checks.timeWindow === "passed") {
    badges.push(`Before ${option.beforeTime}`);
  }
  const hours = option.openingHoursToday;
  const { weather } = option;
  return {
    name: option.name,
    category: option.category,
    travel: travelText(option.travelMinutes, context.transport),
    travelMode: context.transport === "car" ? "drive" : "walk",
    hours: hours
      ? `Open ${hours.opensAt}–${hours.closesAt}`
      : HOURS_UNKNOWN_TEXT,
    hoursUnknown: hours === null,
    rainy: weather !== null && weather.precipitationProbability >= 50,
    weather: weather
      ? `${Math.round(weather.temperatureC)}°C, ${Math.round(weather.precipitationProbability)}% chance of rain`
      : "Weather unavailable",
    hint: option.suitableFor,
    badges,
    alreadyPlanned: option.alreadyPlanned
      ? alreadyPlannedText(
          option.alreadyPlanned,
          context.today,
          context.nowTime,
        )
      : null,
  };
}
