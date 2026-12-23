import type { LatLng } from "@/shared/common";

export type DeviceLocationResult =
  { ok: true; location: LatLng } | { ok: false };

type Geo = Pick<Geolocation, "getCurrentPosition">;

/** How long we wait for the phone to answer before we offer the place box instead. */
export const LOCATION_TIMEOUT_MS = 10_000;

/**
 * Asks the device for its position (only when the traveller taps "Use my location"). Denied, a
 * timeout or no geolocation at all (desktop) all come back as `{ ok: false }`. The position is
 * returned to the caller and never stored here.
 */
export function getDeviceLocation(
  geo: Geo | undefined = typeof navigator === "undefined"
    ? undefined
    : navigator.geolocation,
): Promise<DeviceLocationResult> {
  return new Promise((resolve) => {
    if (!geo) {
      resolve({ ok: false });
      return;
    }
    geo.getCurrentPosition(
      (position) =>
        resolve({
          ok: true,
          location: {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          },
        }),
      () => resolve({ ok: false }),
      { timeout: LOCATION_TIMEOUT_MS, maximumAge: 60_000 },
    );
  });
}

type PermissionsApi = Pick<globalThis.Permissions, "query">;

/**
 * Has the traveller already allowed location in this browser? Asking the Permissions API never
 * shows a prompt. No Permissions API, or any error, counts as "not allowed" (REQ-2.1).
 */
export async function isLocationGranted(
  permissions: PermissionsApi | undefined = typeof navigator === "undefined"
    ? undefined
    : navigator.permissions,
): Promise<boolean> {
  if (!permissions) return false;
  try {
    const status = await permissions.query({ name: "geolocation" });
    return status.state === "granted";
  } catch {
    return false;
  }
}

/**
 * The device position only if the browser already allows it (no new prompt); a denied, slow or
 * missing position gives `null`, and the caller then uses the trip destination.
 */
export async function locationIfAllowed(
  permissions?: PermissionsApi,
  geo?: Geo,
): Promise<LatLng | null> {
  if (!(await isLocationGranted(permissions))) return null;
  const result = await getDeviceLocation(geo);
  return result.ok ? result.location : null;
}
