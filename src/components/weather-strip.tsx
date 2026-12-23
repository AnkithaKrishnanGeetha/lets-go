import { cardStyle } from "@/components/card-style";
import { Button } from "@/components/ui/button";
import { dayTexts } from "@/components/trip-texts";
import type { WeatherLoad } from "@/lib/useWeather";
import { WEATHER_ICONS } from "@/lib/weatherIcons";
import type { WeatherWindow } from "@/lib/dayView";

type Props = {
  window: WeatherWindow;
  weather: WeatherLoad;
  retry: () => void;
};

const box = `p-4 ${cardStyle}`;

/**
 * The hourly weather (REQ-3.2): past day = nothing; more than 7 days ahead = a note; otherwise the
 * strip, "Weather unavailable" (with "Try again" only when the request itself failed) or loading.
 */
export function WeatherStrip({ window, weather, retry }: Props) {
  if (window === "past") return null;

  if (window === "too_far") {
    return (
      <section aria-label="Weather" className={box}>
        <p>{dayTexts.tooFar}</p>
      </section>
    );
  }

  if (weather.status === "failed") {
    return (
      <section aria-label="Weather" className={`${box} flex flex-col gap-3`}>
        <p role="alert">{dayTexts.weatherUnavailable}</p>
        <Button
          type="button"
          onClick={retry}
          className="min-h-11 self-start rounded-full bg-teal-700 px-6 text-white hover:bg-teal-600"
        >
          Try again
        </Button>
      </section>
    );
  }

  if (weather.status === "ready" && weather.data.status === "unavailable") {
    return (
      <section aria-label="Weather" className={box}>
        <p>{dayTexts.weatherUnavailable}</p>
      </section>
    );
  }

  if (weather.status === "ready" && weather.data.status === "available") {
    return (
      <section aria-label="Weather" className={box}>
        <ul
          aria-label="Hourly forecast"
          className="flex gap-1 overflow-x-auto pb-1 md:gap-0"
        >
          {weather.data.hourly.map((hour) => {
            const { icon: Icon, label } = WEATHER_ICONS[hour.condition];
            return (
              <li
                key={hour.hour}
                className="flex w-16 shrink-0 flex-col items-center gap-1 text-sm md:w-[calc(100%/12)]"
              >
                <span className="font-medium text-neutral-900">
                  {hour.hour}
                </span>
                <Icon aria-hidden className="size-6 text-teal-700" />
                <span className="sr-only">{label}</span>
                <span className="font-semibold">
                  {Math.round(hour.temperatureC)}°
                </span>
                <span className="font-medium text-neutral-900">
                  {Math.round(hour.precipitationProbability)} %
                </span>
              </li>
            );
          })}
        </ul>
      </section>
    );
  }

  // Loading. A server answer of "past" or "too_far" cannot happen (the page does not ask for
  // those days), but if the device date and the server disagree at the edge, say it in words.
  if (weather.status === "ready") {
    if (weather.data.status !== "too_far") return null; // "past": no forecast is shown
    return (
      <section aria-label="Weather" className={box}>
        <p>{dayTexts.tooFar}</p>
      </section>
    );
  }
  return (
    <section aria-label="Weather" className={box}>
      <p role="status">{dayTexts.weatherLoading}</p>
    </section>
  );
}
