import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { initialPlanBState, type PlanBState } from "@/lib/planB/session";
import { optionCardView } from "@/lib/planB/optionView";
import type { Transport } from "@/shared/common";
import type { PlanBOption } from "@/shared/planBApi";
import { categoryIconFor, FALLBACK_CATEGORY_ICON } from "./category-icon";
import { LocationStep } from "./location-step";
import { OptionCard } from "./option-card";
import { OptionsStep } from "./options-step";
import { PlanBMessage } from "./plan-b-messages";
import { ReasonStep } from "./reason-step";
import { ConfirmChoice } from "./confirm-choice";
import { Toast } from "@/components/toast";
import { PlanBContext } from "./plan-b-provider";
import { RainLikelyBadge } from "@/components/rain-likely-badge";
import { dayTexts, planBTexts } from "@/components/trip-texts";
import type { Activity } from "@/shared/activity";

const option = (id: string): PlanBOption => ({
  id,
  placeId: `p-${id}`,
  name: `Museum ${id}`,
  category: "museum",
  location: { lat: 49.4, lng: 8.69 },
  travelMinutes: 12,
  openingHoursToday: { opensAt: "10:00", closesAt: "18:00" },
  weather: { temperatureC: 18, precipitationProbability: 20 },
  suitableFor: "Indoor · 12 min away",
  beforeTime: "14:00",
  checks: {
    open: "passed",
    reachable: "passed",
    groupFit: "passed",
    timeWindow: "passed",
  },
});
const context = {
  transport: "walking_public_transport" as const,
  today: "2026-06-14",
  nowTime: "12:00",
};
const noop = () => undefined;

function optionsState(over: Partial<PlanBState> = {}): PlanBState {
  return {
    ...initialPlanBState,
    step: "options",
    sets: [
      {
        requestId: "r1",
        options: [option("a"), option("b"), option("c")],
        affected: null,
      },
    ],
    latestRequestId: "r1",
    ...over,
  };
}
const render = (state: PlanBState, transport: Transport = context.transport) =>
  renderToStaticMarkup(
    <OptionsStep
      state={state}
      transport={transport}
      today={context.today}
      nowTime={context.nowTime}
      onRefresh={noop}
      onChangeReason={noop}
      onChangeLocation={noop}
      onEarlier={noop}
      onNewer={noop}
      onShowOptions={noop}
      onChoose={noop}
    />,
  );

describe("option card (REQ-2.3)", () => {
  it("shows the facts, the badges and an enabled 'Choose this'", () => {
    const html = renderToStaticMarkup(
      <ul>
        <OptionCard
          view={optionCardView(option("a"), context)}
          onChoose={noop}
        />
      </ul>,
    );
    for (const text of [
      "Museum a",
      "museum",
      "12 min walk",
      "Open 10:00–18:00",
      "18°C, 20% chance of rain",
      "Indoor · 12 min away",
      "Open",
      "Reachable",
      "Fits your group",
      "Before 14:00",
    ]) {
      expect(html).toContain(text);
    }
    // The badges are their own list, so this cannot pass on the "Open 10:00–18:00" hours line.
    const badges =
      html.match(/aria-label="Checks passed"[^>]*>(.*?)<\/ul>/)?.[1] ?? "";
    expect(
      [...badges.matchAll(/<li[^>]*>(.*?)<\/li>/g)].map((match) =>
        match[1].replace(/<[^>]*>/g, ""),
      ),
    ).toEqual(["Open", "Reachable", "Fits your group", "Before 14:00"]);
    expect(html).toMatch(/<button[^>]*>Choose this<\/button>/);
    expect(html).not.toMatch(/<button[^>]*disabled[^>]*>Choose this/);
    expect(html).toContain("min-h-11");
  });
  it("has a category icon tile and a small icon before travel, hours and weather", () => {
    const html = renderToStaticMarkup(
      <ul>
        <OptionCard
          view={optionCardView(option("a"), context)}
          onChoose={noop}
        />
      </ul>,
    );
    expect(html).toContain('data-category-icon="museum"');
    // tile + walking figure + clock + sun/cloud + one check mark per passed badge
    expect(html.match(/<svg/g)!.length).toBeGreaterThanOrEqual(1 + 3 + 4);
    expect(html).toContain("lucide-footprints");
    expect(html).toContain("lucide-clock");
    expect(html).toContain("lucide-cloud-sun");
  });
  it("shows a car for driving and a rain cloud for a rainy hour", () => {
    const html = renderToStaticMarkup(
      <ul>
        <OptionCard
          view={optionCardView(
            {
              ...option("a"),
              weather: { temperatureC: 9, precipitationProbability: 80 },
            },
            { ...context, transport: "car" },
          )}
          onChoose={noop}
        />
      </ul>,
    );
    expect(html).toContain("lucide-car");
    expect(html).toContain("lucide-cloud-rain");
  });
});

describe("options step (REQ-2.3, 2.5)", () => {
  it("says what the SERVER named for the shown set: 'Ideas for now' without one, 'Instead of' with one (decision #46)", () => {
    const castle = {
      id: "11111111-1111-4111-8111-111111111111",
      day: "2026-06-14",
      time: "11:00",
      name: "Castle",
      type: "outdoor" as const,
      isPlanB: false,
    };
    expect(render(optionsState())).toContain("Ideas for now");
    // The session's own "Next up" no longer decides the header: the set's answer does.
    expect(render(optionsState({ affected: castle }))).toContain(
      "Ideas for now",
    );
    expect(
      render(
        optionsState({
          sets: [{ requestId: "r1", options: [option("a")], affected: castle }],
        }),
      ),
    ).toContain("Instead of: Castle");
    // After a choice in the session, another card replaces that Plan B activity.
    const museum = {
      ...castle,
      id: "22222222-2222-4222-8222-222222222222",
      name: "Museum",
      isPlanB: true,
    };
    expect(
      render(
        optionsState({
          chosen: museum,
          sets: [{ requestId: "r1", options: [option("a")], affected: castle }],
        }),
      ),
    ).toContain("Instead of: Museum");
  });
  it("lays out three cards stacked on a phone and in a row from laptop width", () => {
    const html = render(optionsState());
    expect(html).toContain("lg:grid-cols-3");
    expect(html.match(/<h3 class="text-lg font-bold">Museum/g)).toHaveLength(3);
  });
  it("shows the walking-times note and no longer says choosing comes next", () => {
    expect(render(optionsState())).toContain(
      "Public transport is not included yet.",
    );
    expect(render(optionsState(), "car")).not.toContain("Public transport");
    expect(render(optionsState())).not.toContain("Choosing comes next.");
  });
  it("offers Show other options, Change reason and Change location under the cards", () => {
    const html = render(optionsState());
    for (const label of [
      "Show other options",
      "Change reason",
      "Change location",
    ]) {
      expect(html).toContain(label);
    }
  });
  it("shows 'Earlier options' only with 2+ sets and 'Back to newer options' when behind", () => {
    expect(render(optionsState())).not.toContain("Earlier options");
    const two = optionsState({
      sets: [
        {
          requestId: "r1",
          options: [option("a"), option("b")],
          affected: null,
        },
        {
          requestId: "r2",
          options: [option("c"), option("d")],
          affected: null,
        },
      ],
      shown: 1,
    });
    expect(render(two)).toContain("Earlier options");
    expect(render(two)).not.toContain("Back to newer options");
    expect(render({ ...two, shown: 0 })).toContain("Back to newer options");
  });
  it("says 'Only a few options fit right now' for one option", () => {
    const one = optionsState({
      sets: [{ requestId: "r1", options: [option("a")], affected: null }],
    });
    expect(render(one)).toContain("Only a few options fit right now");
  });
  it("says 'No suitable places found nearby' without Show other options", () => {
    const html = render({ ...initialPlanBState, step: "none" });
    expect(html).toContain("No suitable places found nearby");
    expect(html).not.toContain("Show other options");
    expect(html).toContain("Change reason");
    expect(html).toContain("Change location");
  });
  it("says 'That's all we found nearby…' with the two change buttons", () => {
    const html = render(optionsState({ step: "all_found" }));
    expect(html).toContain(
      "That&#x27;s all we found nearby. Try a different reason or location.",
    );
    expect(html).toContain("Change reason");
    expect(html).not.toContain("Show other options");
  });
  it("after 'That's all' offers a way back to the options found, and no Earlier/Newer links", () => {
    const sets = [
      { requestId: "r1", options: [option("a"), option("b")], affected: null },
      { requestId: "r2", options: [option("c"), option("d")], affected: null },
    ];
    for (const found of [sets.slice(0, 1), sets]) {
      const html = render(
        optionsState({
          step: "all_found",
          sets: found,
          shown: found.length - 1,
        }),
      );
      expect(html).toContain("Back to my options");
      expect(html).not.toContain("Earlier options");
      expect(html).not.toContain("Back to newer options");
    }
  });
  it("offers Try again next to a failed refresh, but not for a rate limit", () => {
    const failed = render(
      optionsState({
        error: { kind: "generic", message: "Something went wrong." },
      }),
    );
    expect(failed).toContain("Something went wrong.");
    expect(failed).toContain("Try again");
    const limited = render(
      optionsState({
        error: { kind: "rate_limited", message: "Please wait." },
      }),
    );
    expect(limited).toContain("Please wait.");
    expect(limited).not.toContain("Try again");
  });
  it("shows an error message above the cards and keeps Show other options", () => {
    const html = render(
      optionsState({
        error: { kind: "rate_limited", message: "Please wait." },
      }),
    );
    expect(html).toContain("Please wait.");
    expect(html).toContain("Show other options");
  });
});

describe("reason step (REQ-2.1, 2.2)", () => {
  it("shows the five reasons, the free-text box with a 300 counter and the Next up line", () => {
    const html = renderToStaticMarkup(
      <ReasonStep
        nextUp={{
          day: "2026-06-14",
          time: "11:00",
          name: "Castle",
          type: "outdoor",
          isPlanB: false,
        }}
        onChoose={noop}
      />,
    );
    for (const label of ["Rain", "Tired", "Bored", "Sick", "Traffic"]) {
      expect(html).toContain(label);
    }
    // The send button has no visible word, so it carries its name for screen readers.
    expect(html).toContain('aria-label="Find Plan B"');
    expect(html).toContain('maxLength="300"');
    expect(html).toContain("0/300");
    expect(html).toContain("Next up: Castle, 11:00");
    // Five reason tiles in two rows (three, then two), each at least 44 px high, plus a 44 px send button.
    expect(html.match(/col-span-2/g)).toHaveLength(3);
    expect(html.match(/col-span-3/g)).toHaveLength(2);
    expect(html.match(/min-h-20/g)).toHaveLength(5);
    expect(html).toContain("size-11");
  });
  it("says nothing is planned when there is no next activity", () => {
    expect(
      renderToStaticMarkup(<ReasonStep nextUp={undefined} onChoose={noop} />),
    ).toContain("Nothing planned next today.");
  });
});

describe("location step (REQ-2.1, decision 24)", () => {
  const render = (failed: boolean, locating = false) =>
    renderToStaticMarkup(
      <LocationStep
        destinationName="Heidelberg"
        failed={failed}
        locating={locating}
        onUseMyLocation={noop}
        onChoose={noop}
        onSkip={noop}
      />,
    );
  it("always says who receives the location and that it is not saved", () => {
    for (const failed of [false, true]) {
      const html = render(failed);
      expect(html).toContain("sent to Google");
      expect(html).toContain("weather provider");
      expect(html).toContain("It is not saved.");
    }
  });
  it("offers my location, a place and skipping to the destination", () => {
    const html = render(false);
    expect(html).toContain("Use my location");
    expect(html).toContain("Enter a place instead");
    expect(html).toContain("Skip, use Heidelberg");
  });
  it("is headed 'Where are you?'", () => {
    expect(render(false)).toContain("Where are you?");
  });
  it("shows a loading state while the device is asked: disabled button, 'Finding your location…'", () => {
    const html = render(false, true);
    expect(html).toContain("Finding your location…");
    expect(html).toMatch(
      /<button[^>]*disabled[^>]*>Finding your location…<\/button>/,
    );
    expect(render(false)).not.toContain("Finding your location…");
  });
  it("shows the failure message and the place box after the device refuses", () => {
    const html = render(true);
    expect(html).toContain(
      "We couldn&#x27;t get your location. Enter a place instead.",
    );
    expect(html).toContain('role="combobox"');
  });
});

describe("plan b message", () => {
  it("uses an alert for errors and a status for information", () => {
    expect(
      renderToStaticMarkup(<PlanBMessage text="x" tone="error" />),
    ).toContain('role="alert"');
    expect(renderToStaticMarkup(<PlanBMessage text="x" />)).toContain(
      'role="status"',
    );
  });
});

describe("category icons", () => {
  const categories = [
    "museum",
    "cinema",
    "cafe",
    "aquarium",
    "shopping_centre",
    "indoor_play",
    "spa",
    "park",
    "historical",
    "pharmacy",
    "bar",
    "nightclub",
    "casino",
    "attraction",
    "restaurant",
    "clinic",
  ];
  it("gives every known category its own icon", () => {
    const icons = categories.map(categoryIconFor);
    expect(icons.every((icon) => icon !== FALLBACK_CATEGORY_ICON)).toBe(true);
    expect(new Set(icons).size).toBe(categories.length);
  });
  it("falls back to a map pin for an unknown category", () => {
    expect(categoryIconFor("something-new")).toBe(FALLBACK_CATEGORY_ICON);
  });
});

describe("options step: choosing (REQ-2.6)", () => {
  it("shows a message above the cards when Confirm failed", () => {
    const html = renderToStaticMarkup(
      <OptionsStep
        state={optionsState()}
        transport={context.transport}
        today={context.today}
        nowTime={context.nowTime}
        onRefresh={noop}
        onChangeReason={noop}
        onChangeLocation={noop}
        onEarlier={noop}
        onNewer={noop}
        onShowOptions={noop}
        onChoose={noop}
        acceptError={{ kind: "offline", message: "You're offline." }}
      />,
    );
    expect(html).toContain("You&#x27;re offline.");
    // the cards and Show other options stay usable
    expect(html.match(/>Choose this</g)).toHaveLength(3);
    expect(html).toContain("Show other options");
  });
});

describe("confirm dialog (REQ-2.6)", () => {
  it("renders nothing while no choice is pending", () => {
    const html = renderToStaticMarkup(
      <ConfirmChoice
        pending={null}
        saving={false}
        onConfirm={noop}
        onCancel={noop}
        onCloseFocus={noop}
      />,
    );
    expect(html).not.toContain("Please check any booked activities");
  });
});

describe("toast (REQ-2.6)", () => {
  it("shows the exact text with no button", () => {
    const html = renderToStaticMarkup(<Toast message={dayTexts.planUpdated} />);
    expect(html).toContain(
      "Plan updated. Your group sees it when they reload the link.",
    );
    expect(html).not.toContain("<button");
    expect(html).toContain('role="status"');
  });
  it("has a second text for when the day could not be reloaded", () => {
    expect(dayTexts.planUpdatedReload).toBe(
      "Plan updated. Reload the page to see it.",
    );
  });
  it("is an empty status region when there is no message", () => {
    const html = renderToStaticMarkup(<Toast message={null} />);
    expect(html).toContain('role="status"');
    expect(html).not.toContain("data-toast");
  });
});

describe("texts of the pop-up (owner request b, B-27)", () => {
  it("has no visible title or intro line any more", () => {
    expect(Object.keys(planBTexts).includes("intro")).toBe(false);
  });
  it("says where the location goes while waiting without the location step", () => {
    expect(planBTexts.waitingDisclosure).toContain("Google");
    expect(planBTexts.waitingDisclosure).toContain("weather provider");
    expect(planBTexts.waitingDisclosure).toContain("not saved");
  });
});

describe("rain badge (F23)", () => {
  const castle: Activity = {
    day: "2026-06-14",
    time: "11:00",
    name: "Castle",
    type: "outdoor",
    isPlanB: false,
  };
  it("is the static 'Rain likely' pill where there is no Plan B (share link)", () => {
    const html = renderToStaticMarkup(<RainLikelyBadge activity={castle} />);
    expect(html).toContain("Rain likely");
    expect(html).not.toContain("<button");
  });
  it("is the 'Plan B for rain' button on the owner link, at least 44 px high", () => {
    const html = renderToStaticMarkup(
      <PlanBContext.Provider
        value={{ today: castle.day, open: noop, startRain: noop }}
      >
        <RainLikelyBadge activity={castle} />
      </PlanBContext.Provider>,
    );
    expect(html).toMatch(
      /<button[^>]*min-h-11[^>]*>.*Plan B for rain<\/button>/,
    );
    expect(html).not.toContain("Rain likely");
  });
  it("stays the static pill on another day of the trip (REQ-2.1: today only)", () => {
    const html = renderToStaticMarkup(
      <PlanBContext.Provider
        value={{ today: "2026-06-13", open: noop, startRain: noop }}
      >
        <RainLikelyBadge activity={castle} />
      </PlanBContext.Provider>,
    );
    expect(html).toContain("Rain likely");
    expect(html).not.toContain("<button");
  });
});

describe("confirmation text (REQ-2.6, decision #46)", () => {
  it("names the time and the place of what is replaced, or says it is added", () => {
    expect(
      planBTexts.confirmReplaces("Morning walk", "10:00", "Botanical Garden"),
    ).toBe("This replaces Morning walk (10:00, Botanical Garden).");
    expect(planBTexts.confirmReplaces("Castle", "10:00")).toBe(
      "This replaces Castle (10:00).",
    );
    expect(planBTexts.confirmReplaces("Souvenirs")).toBe(
      "This replaces Souvenirs.",
    );
    expect(planBTexts.confirmAdds).toBe("This is added to today's plan.");
  });
});
