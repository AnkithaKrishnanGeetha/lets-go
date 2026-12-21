import { describe, expect, it } from "vitest";
import { emptyForm } from "./formState";
import { formReducer } from "./formReducer";
import { castle, heidelberg, validForm } from "./sampleForm";

describe("emptyForm (REQ-1.4 defaults)", () => {
  it("starts with empty dates and adults, no children, no activities", () => {
    const form = emptyForm();
    expect(form).toMatchObject({
      destination: null,
      startDate: "",
      endDate: "",
      adults: "",
      childAges: [],
      activities: [],
    });
  });

  it("defaults to walking and public transport, with automatic deletion unticked", () => {
    const form = emptyForm();
    expect(form.transport).toBe("walking_public_transport");
    expect(form.autoDeleteAfterTrip).toBe(false);
  });
});

describe("destination", () => {
  it("picking a result fills the text and the place", () => {
    const state = formReducer(emptyForm(), {
      type: "pickDestination",
      place: heidelberg,
    });
    expect(state.destination).toEqual(heidelberg);
    expect(state.destinationText).toBe("Heidelberg");
  });

  it("typing again drops the picked place at once", () => {
    const picked = validForm();
    const state = formReducer(picked, {
      type: "typeDestination",
      text: "Heidelbergx",
    });
    expect(state.destination).toBeNull();
    expect(state.destinationText).toBe("Heidelbergx");
  });
});

describe("children", () => {
  it("adds an empty age, edits one and removes one", () => {
    let state = formReducer(emptyForm(), { type: "addChild" });
    state = formReducer(state, { type: "addChild" });
    state = formReducer(state, { type: "setChildAge", index: 1, value: "8" });
    expect(state.childAges).toEqual(["", "8"]);
    state = formReducer(state, { type: "removeChild", index: 0 });
    expect(state.childAges).toEqual(["8"]);
  });
});

describe("children added with an age", () => {
  it("appends the age at the end and keeps the others", () => {
    let state = formReducer(emptyForm(), { type: "addChildWithAge", age: "5" });
    state = formReducer(state, { type: "addChildWithAge", age: "0" });
    expect(state.childAges).toEqual(["5", "0"]);
  });
});

describe("activities", () => {
  it("adds activities with their own ids, even after one is removed", () => {
    let state = formReducer(emptyForm(), { type: "addActivity" });
    state = formReducer(state, { type: "addActivity" });
    const [first, second] = state.activities;
    expect(first.id).not.toBe(second.id);
    state = formReducer(state, { type: "removeActivity", id: first.id });
    state = formReducer(state, { type: "addActivity" });
    const ids = state.activities.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).not.toContain(first.id);
  });

  it("updates only the activity with that id", () => {
    let state = formReducer(emptyForm(), { type: "addActivity" });
    state = formReducer(state, { type: "addActivity" });
    const [first, second] = state.activities;
    state = formReducer(state, {
      type: "updateActivity",
      id: second.id,
      patch: { name: "Boat tour", day: "2030-06-15", time: "14:00" },
    });
    expect(state.activities[0]).toEqual(first);
    expect(state.activities[1]).toMatchObject({
      name: "Boat tour",
      day: "2030-06-15",
      time: "14:00",
    });
  });

  it("removes an activity", () => {
    let state = formReducer(emptyForm(), { type: "addActivity" });
    state = formReducer(state, {
      type: "removeActivity",
      id: state.activities[0].id,
    });
    expect(state.activities).toEqual([]);
  });

  it("picking a place fills the text and the place; typing again drops the place", () => {
    let state = formReducer(emptyForm(), { type: "addActivity" });
    const id = state.activities[0].id;
    state = formReducer(state, {
      type: "pickActivityPlace",
      id,
      place: castle,
    });
    expect(state.activities[0]).toMatchObject({
      placeText: "Heidelberg Castle",
      place: castle,
    });
    state = formReducer(state, {
      type: "typeActivityPlace",
      id,
      text: "Heidelberg Castl",
    });
    expect(state.activities[0]).toMatchObject({
      placeText: "Heidelberg Castl",
      place: null,
    });
  });
});

describe("other fields", () => {
  it("sets dates, adults, transport and the deletion checkbox", () => {
    let state = formReducer(emptyForm(), {
      type: "setStartDate",
      value: "2030-06-14",
    });
    state = formReducer(state, { type: "setEndDate", value: "2030-06-16" });
    state = formReducer(state, { type: "setAdults", value: "2" });
    state = formReducer(state, { type: "setTransport", value: "car" });
    state = formReducer(state, { type: "setAutoDelete", value: true });
    expect(state).toMatchObject({
      startDate: "2030-06-14",
      endDate: "2030-06-16",
      adults: "2",
      transport: "car",
      autoDeleteAfterTrip: true,
    });
  });

  it("never changes the state it was given", () => {
    const before = validForm();
    const snapshot = JSON.stringify(before);
    formReducer(before, { type: "addChild" });
    formReducer(before, { type: "typeDestination", text: "x" });
    expect(JSON.stringify(before)).toBe(snapshot);
  });
});
