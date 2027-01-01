// The tab bar's rules (REQ-1.7), kept free of React so they can be tested on their own.
//
// LIMITATION (follow-up F20): "today" is the DEVICE's local date (see todayIso in
// tripForm/pastDates.ts), not the destination's. Someone planning from another time zone can see
// Today enabled or greyed out one day early or late. A future release should use the
// destination's time zone.

export type TripRole = "owner" | "share";
export type TabId = "today" | "trip" | "share" | "settings";
export type Tab = { id: TabId; label: string };

const OWNER_TABS: Tab[] = [
  { id: "today", label: "Today" },
  { id: "trip", label: "Trip" },
  { id: "share", label: "Share" },
  { id: "settings", label: "Settings" },
];

/** Owner link: 4 tabs. Share link: only Today and Trip (REQ-1.7). */
export function tabsFor(role: TripRole): Tab[] {
  return role === "owner" ? OWNER_TABS : OWNER_TABS.slice(0, 2);
}

export type TodayState =
  { kind: "open"; date: string } | { kind: "disabled"; hint: string };

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/** "2026-06-13" → "13 June". Fixed English wording, the same on every device. */
export function formatDayMonth(isoDate: string): string {
  const [, month, day] = isoDate.split("-").map(Number);
  return `${day} ${MONTHS[month - 1]}`;
}

/**
 * Can the Today tab be used? Dates are YYYY-MM-DD, so comparing them as text is correct.
 * The first and the last day of the trip count as inside the trip.
 */
export function todayState(
  startDate: string,
  endDate: string,
  today: string,
): TodayState {
  if (today < startDate) {
    return {
      kind: "disabled",
      hint: `Your trip starts on ${formatDayMonth(startDate)}`,
    };
  }
  if (today > endDate) {
    return { kind: "disabled", hint: "Your trip has ended" };
  }
  return { kind: "open", date: today };
}

function basePath(token: string): string {
  return `/trips/${encodeURIComponent(token)}`;
}

/** Where a tab goes. Today goes straight to the day for `todayDate`. */
export function tabHref(
  token: string,
  tab: TabId,
  todayDate: string | null,
): string {
  switch (tab) {
    case "today":
      return `${basePath(token)}/day/${todayDate ?? ""}`;
    case "trip":
      return basePath(token);
    case "share":
      return `${basePath(token)}/share`;
    case "settings":
      return `${basePath(token)}/settings`;
  }
}

/**
 * Whether the page shows the tab bar. The Edit trip screen doesn't (REQ-1.7): "Cancel" and
 * "Save trip" are its only ways out, so a half-edited form is never left by a tab.
 */
export function showsTabBar(pathname: string, token: string): boolean {
  const base = basePath(token);
  const rest = pathname.startsWith(base) ? pathname.slice(base.length) : "";
  return !/^\/edit\/?$/.test(rest);
}

/**
 * Which tab is highlighted for the page the user is on. A day page highlights Today only when it
 * is today's day; any other day belongs to the Trip tab (days are opened from there).
 */
export function currentTab(
  pathname: string,
  token: string,
  today: string,
): TabId {
  const base = basePath(token);
  const rest = pathname.startsWith(base) ? pathname.slice(base.length) : "";
  if (rest === "/share") return "share";
  if (rest === "/settings") return "settings";
  const day = /^\/day\/([^/]+)\/?$/.exec(rest);
  if (day && day[1] === today) return "today";
  return "trip";
}
