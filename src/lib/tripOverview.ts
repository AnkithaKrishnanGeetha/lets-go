// Pure helpers for the trip overview (REQ-1.5), kept free of React so they can be tested alone.
//
// "Today" is the device's date (limitation: follow-up F20); the caller passes it in.

import { dayNumber } from "@/shared/common";
import type { Activity } from "@/shared/activity";
import type { Group, Trip } from "@/shared/trip";
import { formatDayMonth } from "@/lib/tripTabs";

/** Shown in the time column of an activity that has no time. */
export const NO_TIME_LABEL = "No set time";
/** A day card shows at most this many activities; the rest become "+N more". */
export const MAX_ACTIVITIES_ON_CARD = 3;

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function isoFromDayNumber(day: number): string {
  return new Date(day * 86_400_000).toISOString().slice(0, 10);
}

/** Every date from the start date to the end date, both included. Empty for bad input. */
export function daysOfTrip(startDate: string, endDate: string): string[] {
  const start = dayNumber(startDate);
  const end = dayNumber(endDate);
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return [];
  const days: string[] = [];
  for (let day = start; day <= end; day++) days.push(isoFromDayNumber(day));
  return days;
}

/**
 * Activities in the order shown (F14): by time, activities without a time last, same time by
 * name. Returns a new list; the input is not changed.
 */
export function orderActivities(activities: Activity[]): Activity[] {
  return [...activities].sort((a, b) => {
    if (a.time && b.time && a.time !== b.time) return a.time < b.time ? -1 : 1;
    if (a.time && !b.time) return -1;
    if (!a.time && b.time) return 1;
    return a.name.localeCompare(b.name);
  });
}

/** "2026-06-13", 2 → "Day 2 · Sat 13 June". Fixed English wording, the same on every device. */
export function formatDayHeading(isoDate: string, dayIndex: number): string {
  const weekday =
    WEEKDAYS[new Date(dayNumber(isoDate) * 86_400_000).getUTCDay()];
  return `Day ${dayIndex} · ${weekday} ${formatDayMonth(isoDate)}`;
}

/** "13 June 2026" */
export function formatFullDate(isoDate: string): string {
  return `${formatDayMonth(isoDate)} ${isoDate.slice(0, 4)}`;
}

/** "13 June – 15 June 2026", or just "13 June 2026" for a one-day trip. */
export function formatTripDates(startDate: string, endDate: string): string {
  if (startDate === endDate) return formatFullDate(startDate);
  if (startDate.slice(0, 4) === endDate.slice(0, 4)) {
    return `${formatDayMonth(startDate)} – ${formatFullDate(endDate)}`;
  }
  return `${formatFullDate(startDate)} – ${formatFullDate(endDate)}`;
}

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

/** "2 adults, 2 children (ages 4 and 7)"; "1 adult" when alone and no children. */
export function describeGroup(group: Group): string {
  const adults = plural(group.adults, "adult", "adults");
  const ages = group.childrenAges;
  if (ages.length === 0) return adults;
  const list =
    ages.length === 1
      ? `${ages[0]}`
      : `${ages.slice(0, -1).join(", ")} and ${ages[ages.length - 1]}`;
  const label = ages.length === 1 ? "age" : "ages";
  return `${adults}, ${plural(ages.length, "child", "children")} (${label} ${list})`;
}

/** "Deleted automatically on 12 March 2027" */
export function describeDeletion(deleteAfter: string): string {
  return `Deleted automatically on ${formatFullDate(deleteAfter)}`;
}

export type DayCard = {
  date: string;
  /** 1 for the first day of the trip. */
  dayIndex: number;
  heading: string;
  /** At most 3, already in display order. */
  activities: Activity[];
  /** How many more activities the day has beyond the ones shown. */
  moreCount: number;
  isToday: boolean;
};

/** One card per day of the trip, with its first 3 activities in display order. */
export function dayCards(trip: Trip, today: string): DayCard[] {
  return daysOfTrip(trip.startDate, trip.endDate).map((date, index) => {
    const ordered = orderActivities(
      trip.activities.filter((activity) => activity.day === date),
    );
    return {
      date,
      dayIndex: index + 1,
      heading: formatDayHeading(date, index + 1),
      activities: ordered.slice(0, MAX_ACTIVITIES_ON_CARD),
      moreCount: Math.max(0, ordered.length - MAX_ACTIVITIES_ON_CARD),
      isToday: date === today,
    };
  });
}
