import { Lock, Plus, Trash2 } from "lucide-react";
import { FormCard, pillControl } from "./form-card";
import { FormField } from "@/components/form-field";
import { PlaceSearchBox } from "@/components/place-search-box";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { editableDays, isLockedActivity } from "@/lib/tripForm/editRules";
import type { ActivityForm } from "@/lib/tripForm/formState";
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

/**
 * Edit trip (REQ-1.6, decision #47): an activity on a past day, shown but locked. No boxes and no
 * Remove button; a server message about it (for example after a second device changed it) still
 * shows here.
 */
function LockedActivity({
  activity,
  error,
}: {
  activity: ActivityForm;
  error: string | undefined;
}) {
  const details = [
    dayLabel(activity.day),
    activity.time,
    activity.name,
    activity.place?.name,
  ].filter(Boolean);
  return (
    <div
      data-locked-activity
      className="flex flex-col gap-1 rounded-2xl border border-white/40 bg-white/25 p-4 text-neutral-800"
    >
      <p className="font-medium">{details.join(" · ")}</p>
      <p className="flex items-center gap-1.5 text-sm">
        <Lock aria-hidden className="size-3.5" /> Past day, can&apos;t be
        changed
      </p>
      {error ? (
        <p role="alert" className="text-sm font-medium text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function ActivitiesSection({
  state,
  dispatch,
  errors,
  disabled,
  edit,
}: SectionProps) {
  // Edit trip: new and editable activities go on today or later only.
  const days = edit
    ? editableDays(state.startDate, state.endDate, edit.today)
    : tripDays(state.startDate, state.endDate);
  return (
    <FormCard title="Activities (optional)">
      {state.activities.map((activity, index) => {
        const key = `activities.${index}`;
        const base = `activity-${activity.key}`;
        if (edit && isLockedActivity(activity, edit.stored, edit.today)) {
          return (
            <LockedActivity
              key={activity.key}
              activity={activity}
              error={errors[`${key}.day`]}
            />
          );
        }
        // A day that is no longer inside the trip dates stays selectable so its error is visible.
        const staleDay =
          activity.day !== "" && !days.includes(activity.day)
            ? activity.day
            : null;
        return (
          <div
            key={activity.key}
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
                        key: activity.key,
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
                        key: activity.key,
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
                      key: activity.key,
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
                dispatch({ type: "typeActivityPlace", key: activity.key, text })
              }
              onPick={(place) =>
                dispatch({
                  type: "pickActivityPlace",
                  key: activity.key,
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
                dispatch({ type: "removeActivity", key: activity.key })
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
