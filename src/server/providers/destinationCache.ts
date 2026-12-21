import "server-only";
import type { Destination } from "./places";

// Destination search results kept briefly (build rules §9.3), so typing the same text again
// (or a second person searching it) does not cost another Google call.
const CACHE_MS = 5 * 60 * 1000;
const MAX_ENTRIES = 500;

type Entry = { at: number; destinations: Destination[] };
const cache = new Map<string, Entry>();

// Upper and lower case give the same Google answer for our purposes.
function keyOf(text: string): string {
  return text.trim().toLowerCase();
}

export function getCachedDestinations(text: string): Destination[] | undefined {
  const entry = cache.get(keyOf(text));
  if (!entry || Date.now() - entry.at >= CACHE_MS) return undefined;
  // A copy, so a caller that changes the list cannot change what is cached.
  return [...entry.destinations];
}

export function storeDestinations(
  text: string,
  destinations: Destination[],
): void {
  const now = Date.now();
  for (const [oldKey, entry] of cache) {
    if (now - entry.at >= CACHE_MS) cache.delete(oldKey);
  }
  // Still full: drop the oldest entries (a Map keeps insertion order).
  while (cache.size >= MAX_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest === undefined) break;
    cache.delete(oldest);
  }
  cache.set(keyOf(text), { at: now, destinations: [...destinations] });
}

export function clearDestinationCache(): void {
  cache.clear();
}
