"use client";

import { useState, type KeyboardEvent } from "react";
import { FormField } from "@/components/form-field";
import { Input } from "@/components/ui/input";
import { formMessages } from "@/lib/tripForm/messages";
import type { PickedPlace } from "@/lib/tripForm/formState";
import { placeListView } from "@/lib/tripForm/placeListView";
import { nextActiveIndex } from "@/lib/tripForm/placeSearchKeys";
import { usePlaceSearch } from "@/lib/tripForm/usePlaceSearch";

type Props = {
  id: string;
  label: string;
  value: string;
  picked: PickedPlace | null;
  onType: (text: string) => void;
  onPick: (place: PickedPlace) => void;
  error?: string | null;
  disabled?: boolean;
};

/**
 * A text box with a list of real places under it (ARIA combobox). The list comes from the backend
 * search; picking a result is the only way to set a place. The Google note is always visible.
 */
export function PlaceSearchBox({
  id,
  label,
  value,
  picked,
  onType,
  onPick,
  error,
  disabled,
}: Props) {
  const search = usePlaceSearch(value, picked === null && !disabled);
  const [active, setActive] = useState(-1);
  // Closed by Escape or by leaving the box; typing, focusing the box or ArrowDown opens it again.
  const [dismissed, setDismissed] = useState(false);
  const view = placeListView({
    value,
    picked: picked !== null,
    disabled: Boolean(disabled),
    dismissed,
    search,
  });
  const hasOptions = view.kind === "options";
  const messageText =
    view.kind === "message"
      ? view.text
      : view.kind === "searching"
        ? "Searching…"
        : view.kind === "empty"
          ? "No places found"
          : "";
  const listId = `${id}-list`;

  function pick(place: PickedPlace) {
    setActive(-1);
    onPick(place);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      setDismissed(true);
      setActive(-1);
    } else if (event.key === "ArrowDown" && dismissed) {
      event.preventDefault();
      setDismissed(false);
    } else if (!hasOptions) {
      return;
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setActive(nextActiveIndex(active, event.key, search.places.length));
    } else if (event.key === "Enter" && active >= 0 && search.places[active]) {
      event.preventDefault();
      pick(search.places[active]);
    }
  }

  return (
    <FormField
      id={id}
      label={label}
      hint={formMessages.googleNote}
      error={error}
    >
      {(control) => (
        <div className="relative">
          <Input
            {...control}
            role="combobox"
            aria-expanded={hasOptions}
            aria-controls={hasOptions ? listId : undefined}
            aria-autocomplete="list"
            // Tells a pop-up around the box that Escape belongs to the list while it is open (B-22).
            data-list-open={view.kind !== "closed"}
            aria-activedescendant={
              hasOptions && active >= 0 ? `${id}-option-${active}` : undefined
            }
            autoComplete="off"
            disabled={disabled}
            value={value}
            onChange={(event) => {
              setActive(-1);
              setDismissed(false);
              onType(event.target.value);
            }}
            onKeyDown={onKeyDown}
            // Leaving the box closes the list. Picking uses mouse-down with preventDefault, so
            // the box keeps focus until the pick is done and this does not break it.
            onFocus={() => setDismissed(false)}
            // After Escape the box keeps focus, so a click must reopen the list too.
            onClick={() => setDismissed(false)}
            onBlur={() => {
              setDismissed(true);
              setActive(-1);
            }}
            className="min-h-11 rounded-full border-white/60 bg-white/70 px-4 text-neutral-900 placeholder:text-neutral-500"
          />
          {/* Always in the page, so screen readers announce text changes. The visible copy is hidden from them. */}
          <div role="status" className="sr-only">
            {messageText}
          </div>
          {view.kind === "closed" ? null : (
            <div className="absolute z-10 mt-1 w-full overflow-hidden rounded-2xl border border-neutral-200 bg-white text-neutral-900 shadow-lg">
              {hasOptions ? (
                <ul id={listId} role="listbox" aria-label={label}>
                  {search.places.map((place, index) => (
                    <li
                      key={place.placeId}
                      id={`${id}-option-${index}`}
                      role="option"
                      aria-selected={index === active}
                      // mouse-down (not click) so the pick happens before the box loses focus
                      onMouseDown={(event) => {
                        if (event.button !== 0) return;
                        event.preventDefault();
                        pick(place);
                      }}
                      className={`flex min-h-11 cursor-pointer items-center px-4 py-2 text-sm ${index === active ? "bg-teal-100" : "hover:bg-neutral-100"}`}
                    >
                      {place.name}
                    </li>
                  ))}
                </ul>
              ) : (
                <p
                  aria-hidden="true"
                  className={`px-4 py-3 text-sm ${view.kind === "message" ? "text-red-700" : "text-neutral-600"}`}
                >
                  {messageText}
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </FormField>
  );
}
