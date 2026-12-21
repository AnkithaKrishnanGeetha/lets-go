export type ListKey = "ArrowDown" | "ArrowUp";

/** Which suggestion is highlighted after an arrow key. -1 = none; the list wraps around. */
export function nextActiveIndex(
  current: number,
  key: ListKey,
  count: number,
): number {
  if (count <= 0) return -1;
  if (key === "ArrowDown") return current >= count - 1 ? 0 : current + 1;
  return current <= 0 ? count - 1 : current - 1;
}
