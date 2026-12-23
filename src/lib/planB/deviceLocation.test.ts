import { describe, expect, it } from "vitest";
import { getDeviceLocation } from "./deviceLocation";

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
