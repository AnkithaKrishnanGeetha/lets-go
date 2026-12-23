"use client";

import { DayActions } from "@/components/day-actions";
import { DayActivities } from "@/components/day-activities";
import { DayHeader } from "@/components/day-header";
import { DayNotFound } from "@/components/day-not-found";
import { TripScenery } from "@/components/trip-scenery";
import { useTripData } from "@/components/trip-context";
import { WeatherStrip } from "@/components/weather-strip";
import { dayInTrip, neighbours, weatherWindow } from "@/lib/dayView";
import { daysOfTrip, orderActivities } from "@/lib/tripOverview";
import { useNow } from "@/lib/useNow";
import { useWeather } from "@/lib/useWeather";

/**
 * The daily view (REQ-3.1, 3.2) for /trips/[token]/day/[date]. The layout has already loaded the
 * trip; a date that is not a day of the trip shows "This day isn't part of your trip".
 */
export function DayPage({ date }: { date: string }) {
  const { token, role, data, today } = useTripData();
  const { trip } = data;
  const now = useNow();
  const day = dayInTrip(trip, date);
  const window = weatherWindow(date, today);
  const { retry, ...weather } = useWeather(
    token,
    date,
    day !== null && window === "load",
  );

  return (
    <>
      <TripScenery src="/images/scenery-settings.jpg" />
      <main className="relative mx-auto w-full max-w-2xl px-5 py-8">
        {day === null ? (
          <DayNotFound token={token} />
        ) : (
          <div className="flex flex-col gap-6">
            <DayHeader
              token={token}
              destination={trip.destination.name}
              date={day}
              dayIndex={
                daysOfTrip(trip.startDate, trip.endDate).indexOf(day) + 1
              }
              isToday={day === today}
              {...neighbours(trip, day)}
            />
            <WeatherStrip window={window} weather={weather} retry={retry} />
            <DayActivities
              activities={orderActivities(
                trip.activities.filter((activity) => activity.day === day),
              )}
              weather={weather.status === "ready" ? weather.data : null}
              now={day === today ? now : null}
            />
            <DayActions role={role} token={token} trip={trip} today={today} />
          </div>
        )}
      </main>
    </>
  );
}
