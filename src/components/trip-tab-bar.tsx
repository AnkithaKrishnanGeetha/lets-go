import Link from "next/link";
import { CalendarDays, Map, Settings, Share2 } from "lucide-react";
import type { ComponentType } from "react";
import {
  currentTab,
  tabHref,
  tabsFor,
  todayState,
  type TabId,
  type TripRole,
} from "@/lib/tripTabs";

const icons: Record<TabId, ComponentType<{ className?: string }>> = {
  today: CalendarDays,
  trip: Map,
  share: Share2,
  settings: Settings,
};

type Props = {
  role: TripRole;
  token: string;
  startDate: string;
  endDate: string;
  /** The device's local date (YYYY-MM-DD). */
  today: string;
  pathname: string;
};

/**
 * The tab bar (REQ-1.7): fixed at the bottom on phones, a row under the header from laptop width.
 * Today is greyed out (not a link) outside the trip dates, with a short hint saying why.
 */
export function TripTabBar({
  role,
  token,
  startDate,
  endDate,
  today,
  pathname,
}: Props) {
  const todayInfo = todayState(startDate, endDate, today);
  const current = currentTab(pathname, token, today);

  return (
    <nav
      aria-label="Trip"
      data-trip-tab-bar
      data-has-hint={todayInfo.kind === "disabled" ? "" : undefined}
      className="fixed inset-x-0 bottom-0 z-20 border-t border-white/10 bg-[#0a1a30] md:relative md:border-b md:border-t-0"
    >
      <div className="mx-auto w-full max-w-5xl">
        {todayInfo.kind === "disabled" && (
          <p
            id="today-hint"
            className="px-5 pt-2 text-center text-sm font-medium text-white md:text-left"
          >
            {todayInfo.hint}
          </p>
        )}
        <ul className="flex md:gap-2 md:px-3">
          {tabsFor(role).map((tab) => {
            const Icon = icons[tab.id];
            const isCurrent = tab.id === current;
            const disabled = tab.id === "today" && todayInfo.kind !== "open";
            const classes = `flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 px-3 text-sm font-semibold md:min-h-12 md:flex-none md:flex-row md:gap-2 md:px-4 ${
              isCurrent
                ? "text-teal-300 md:border-b-2 md:border-teal-300"
                : "text-white hover:text-teal-200"
            }`;
            return (
              <li key={tab.id} className="flex flex-1 md:flex-none">
                {disabled ? (
                  <span
                    role="link"
                    aria-disabled="true"
                    aria-describedby="today-hint"
                    className={`${classes} cursor-not-allowed text-white/70 hover:text-white/70`}
                  >
                    <Icon aria-hidden className="size-5" />
                    {tab.label}
                  </span>
                ) : (
                  <Link
                    href={tabHref(
                      token,
                      tab.id,
                      todayInfo.kind === "open" ? todayInfo.date : null,
                    )}
                    aria-current={isCurrent ? "page" : undefined}
                    className={`${classes} w-full`}
                  >
                    <Icon aria-hidden className="size-5" />
                    {tab.label}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}
