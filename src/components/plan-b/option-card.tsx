import {
  Car,
  Check,
  Clock,
  CloudRain,
  CloudSun,
  Footprints,
} from "lucide-react";
import { CategoryIcon } from "@/components/plan-b/category-icon";
import { planBTexts } from "@/components/trip-texts";
import type { OptionCardView } from "@/lib/planB/optionView";

/** One line of facts with a small icon in front (decorative). */
function Fact({
  icon,
  className = "font-medium",
  children,
}: {
  icon: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <p className={`flex items-start gap-2 text-sm ${className}`}>
      <span aria-hidden className="mt-0.5 shrink-0 text-teal-300">
        {icon}
      </span>
      <span>{children}</span>
    </p>
  );
}

/** One option (REQ-2.3). "Choose this" asks for the confirmation (REQ-2.6). */
export function OptionCard({
  view,
  onChoose,
}: {
  view: OptionCardView;
  /** Gets the tapped button, so the focus can go back to it after the confirmation. */
  onChoose: (trigger: HTMLElement) => void;
}) {
  const TravelIcon = view.travelMode === "drive" ? Car : Footprints;
  const WeatherIcon = view.rainy ? CloudRain : CloudSun;
  return (
    <li className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-white/10 p-4 text-white backdrop-blur">
      <div className="flex items-center gap-3">
        <CategoryIcon category={view.category} />
        <div className="min-w-0">
          <h3 className="text-lg font-bold">{view.name}</h3>
          <p className="text-sm font-medium text-white">{view.category}</p>
        </div>
      </div>
      <div className="grid gap-1.5">
        <Fact icon={<TravelIcon className="size-4" />}>{view.travel}</Fact>
        <Fact
          icon={<Clock className="size-4" />}
          className={
            view.hoursUnknown ? "font-semibold text-amber-300" : "font-medium"
          }
        >
          {view.hours}
        </Fact>
        <Fact icon={<WeatherIcon className="size-4" />}>{view.weather}</Fact>
      </div>
      <p className="text-sm">{view.hint}</p>
      {view.alreadyPlanned ? (
        <p className="text-sm font-semibold text-teal-300">
          {view.alreadyPlanned}
        </p>
      ) : null}
      {view.badges.length > 0 ? (
        <ul aria-label="Checks passed" className="flex flex-wrap gap-1.5">
          {view.badges.map((badge) => (
            <li
              key={badge}
              className="inline-flex items-center gap-1 rounded-full bg-teal-300 px-3 py-1 text-xs font-bold text-teal-950"
            >
              <Check aria-hidden className="size-3" />
              {badge}
            </li>
          ))}
        </ul>
      ) : null}
      <button
        type="button"
        onClick={(event) => onChoose(event.currentTarget)}
        className="mt-auto min-h-11 rounded-full bg-teal-700 px-6 font-semibold text-white hover:bg-teal-600 focus-visible:ring-2 focus-visible:ring-teal-300"
      >
        {planBTexts.chooseThis}
      </button>
    </li>
  );
}
