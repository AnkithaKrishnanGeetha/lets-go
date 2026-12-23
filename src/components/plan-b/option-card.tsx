import { planBTexts } from "@/components/trip-texts";
import type { OptionCardView } from "@/lib/planB/optionView";

/** One option (REQ-2.3). "Choose this" is shown but disabled until 11e adds the confirm step. */
export function OptionCard({ view }: { view: OptionCardView }) {
  return (
    <li className="flex flex-col gap-2 rounded-2xl border border-neutral-200 p-4">
      <div>
        <h3 className="text-lg font-semibold">{view.name}</h3>
        <p className="text-sm text-neutral-600">
          {view.category} · {view.travel}
        </p>
      </div>
      <p
        className={`text-sm ${view.hoursUnknown ? "font-medium text-amber-800" : ""}`}
      >
        {view.hours}
      </p>
      <p className="text-sm">{view.weather}</p>
      <p className="text-sm">{view.hint}</p>
      {view.alreadyPlanned ? (
        <p className="text-sm font-medium text-teal-900">
          {view.alreadyPlanned}
        </p>
      ) : null}
      {view.badges.length > 0 ? (
        <ul aria-label="Checks passed" className="flex flex-wrap gap-1.5">
          {view.badges.map((badge) => (
            <li
              key={badge}
              className="rounded-full bg-teal-100 px-3 py-1 text-xs font-semibold text-teal-900"
            >
              {badge}
            </li>
          ))}
        </ul>
      ) : null}
      <button
        type="button"
        disabled
        className="mt-auto min-h-11 rounded-full bg-teal-700 px-6 font-medium text-white disabled:opacity-50"
      >
        {planBTexts.chooseThis}
      </button>
    </li>
  );
}
