import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  Sun,
} from "lucide-react";
import type { ComponentType } from "react";
import type { WeatherCondition } from "@/shared/weather";

type Icon = ComponentType<{ className?: string }>;

/** The icon and the words (for screen readers) for each weather condition. */
export const WEATHER_ICONS: Record<
  WeatherCondition,
  { icon: Icon; label: string }
> = {
  clear: { icon: Sun, label: "Clear" },
  partly_cloudy: { icon: CloudSun, label: "Partly cloudy" },
  cloudy: { icon: Cloud, label: "Cloudy" },
  fog: { icon: CloudFog, label: "Fog" },
  drizzle: { icon: CloudDrizzle, label: "Drizzle" },
  rain: { icon: CloudRain, label: "Rain" },
  snow: { icon: CloudSnow, label: "Snow" },
  thunderstorm: { icon: CloudLightning, label: "Thunderstorm" },
};
