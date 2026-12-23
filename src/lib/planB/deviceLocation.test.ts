import { describe, expect, it } from "vitest";
import {
  getDeviceLocation,
  isLocationGranted,
  locationIfAllowed,
} from "./deviceLocation";

describe("getDeviceLocation", () => {
  it("returns the position when the device allows it", async () => {
    const geo = {
      getCurrentPosition: (ok: PositionCallback) =>
        ok({
          coords: { latitude: 49.4, longitude: 8.69 },
        } as GeolocationPosition),
    };
    await expect(getDeviceLocation(geo)).resolves.toEqual({
      ok: true,
      location: { lat: 49.4, lng: 8.69 },
    });
  });
  it("fails when the traveller denies it or it times out", async () => {
    const geo = {
      getCurrentPosition: (
        _ok: PositionCallback,
        fail?: PositionErrorCallback | null,
      ) => fail?.({ code: 1 } as GeolocationPositionError),
    };
    await expect(getDeviceLocation(geo)).resolves.toEqual({ ok: false });
  });
  it("fails when there is no geolocation at all (desktop)", async () => {
    await expect(getDeviceLocation(undefined)).resolves.toEqual({ ok: false });
  });
});

const permission = (state: string) => ({
  query: () => Promise.resolve({ state } as PermissionStatus),
});
const goodGeo = {
  getCurrentPosition: (ok: PositionCallback) =>
    ok({ coords: { latitude: 49.4, longitude: 8.69 } } as GeolocationPosition),
};
const badGeo = {
  getCurrentPosition: (
    _ok: PositionCallback,
    fail?: PositionErrorCallback | null,
  ) => fail?.({ code: 1 } as GeolocationPositionError),
};

describe("isLocationGranted (B-27)", () => {
  it("is true only when the browser says granted", async () => {
    expect(await isLocationGranted(permission("granted"))).toBe(true);
    expect(await isLocationGranted(permission("prompt"))).toBe(false);
    expect(await isLocationGranted(permission("denied"))).toBe(false);
  });
  it("is false without a Permissions API or when asking fails", async () => {
    expect(await isLocationGranted(undefined)).toBe(false);
    const broken = { query: () => Promise.reject(new Error("no")) };
    expect(await isLocationGranted(broken)).toBe(false);
  });
});

describe("locationIfAllowed (B-27, F23)", () => {
  it("gives the device position when allowed", async () => {
    expect(await locationIfAllowed(permission("granted"), goodGeo)).toEqual({
      lat: 49.4,
      lng: 8.69,
    });
  });
  it("gives null when not allowed, without asking the device", async () => {
    let asked = false;
    const geo = {
      getCurrentPosition: () => {
        asked = true;
      },
    };
    expect(await locationIfAllowed(permission("prompt"), geo)).toBeNull();
    expect(asked).toBe(false);
  });
  it("gives null when the device then fails", async () => {
    expect(await locationIfAllowed(permission("granted"), badGeo)).toBeNull();
  });
});
