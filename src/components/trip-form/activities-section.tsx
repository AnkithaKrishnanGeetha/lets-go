import { Plus, Trash2 } from "lucide-react";
import { FormCard, pillControl } from "./form-card";
import { FormField } from "@/components/form-field";
import { PlaceSearchBox } from "@/components/place-search-box";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { tripDays } from "@/lib/tripForm/tripDays";
import type { SectionProps } from "./trip-form-parts";

function dayLabel(day: string): string {
  const date = new Date(`${day}T00:00:00Z`);
  return date.toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

export function ActivitiesSection({
  state,
  dispatch,
  errors,
  disabled,
}: SectionProps) {
  const days = tripDays(state.startDate, state.endDate);
  return (
    <FormCard title="Activities (optional)">
      {state.activities.map((activity, index) => {
        const key = `activities.${index}`;
        const base = `activity-${activity.id}`;
        // A day that is no longer inside the trip dates stays selectable so its error is visible.
        const staleDay =
          activity.day !== "" && !days.includes(activity.day)
            ? activity.day
            : null;
        return (
          <div
            key={activity.id}
            className="flex flex-col gap-3 rounded-2xl border border-white/50 bg-white/40 p-4"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField
                id={`${base}-day`}
                label="Day"
                error={errors[`${key}.day`]}
              >
                {(control) => (
                  <select
                    {...control}
                    value={activity.day}
                    disabled={disabled || (days.length === 0 && !staleDay)}
                    onChange={(e) =>
                      dispatch({
                        type: "updateActivity",
                        id: activity.id,
                        patch: { day: e.target.value },
                      })
                    }
                    className={pillControl}
                  >
                    <option value="">
                      {days.length === 0
                        ? "Pick trip dates first"
                        : "Choose a day"}
                    </option>
                    {staleDay ? (
                      <option value={staleDay}>{dayLabel(staleDay)}</option>
                    ) : null}
                    {days.map((day) => (
                      <option key={day} value={day}>
                        {dayLabel(day)}
                      </option>
                    ))}
                  </select>
                )}
              </FormField>
              <FormField
                id={`${base}-time`}
                label="Time (optional)"
                error={errors[`${key}.time`]}
              >
                {(control) => (
                  <Input
                    {...control}
                    type="time"
                    value={activity.time}
                    disabled={disabled}
                    onChange={(e) =>
                      dispatch({
                        type: "updateActivity",
                        id: activity.id,
                        patch: { time: e.target.value },
                      })
                    }
                    className={pillControl}
                  />
                )}
              </FormField>
            </div>
            <FormField
              id={`${base}-name`}
              label="Activity name"
              error={errors[`${key}.name`]}
            >
              {(control) => (
                <Input
                  {...control}
                  value={activity.name}
                  disabled={disabled}
                  onChange={(e) =>
                    dispatch({
                      type: "updateActivity",
                      id: activity.id,
                      patch: { name: e.target.value },
                    })
                  }
                  className={pillControl}
                />
              )}
            </FormField>
            <PlaceSearchBox
              id={`${base}-place`}
              label="Place (optional)"
              value={activity.placeText}
              picked={activity.place}
              onType={(text) =>
                dispatch({ type: "typeActivityPlace", id: activity.id, text })
              }
              onPick={(place) =>
                dispatch({
                  type: "pickActivityPlace",
                  id: activity.id,
                  place,
                })
              }
              error={errors[`${key}.place`]}
              disabled={disabled}
            />
            <Button
              type="button"
              variant="ghost"
              disabled={disabled}
              onClick={() =>
                dispatch({ type: "removeActivity", id: activity.id })
              }
              className="min-h-11 self-start rounded-full px-4 text-red-800 hover:bg-red-100"
            >
              <Trash2 aria-hidden /> Remove
            </Button>
          </div>
        );
      })}
      <Button
        type="button"
        variant="ghost"
        disabled={disabled}
        onClick={() => dispatch({ type: "addActivity" })}
        className="min-h-11 rounded-full border border-dashed border-neutral-500 px-5 font-semibold text-neutral-900 hover:bg-white/60"
      >
        <Plus aria-hidden /> Add activity
      </Button>
    </FormCard>
  );
}
