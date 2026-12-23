/**
 * Numbers asynchronous requests so only the newest answer counts (B-25). `next()` starts a new
 * one and makes every older one stale; `bump()` makes the running one stale without starting
 * another (the traveller moved on); `isCurrent(n)` asks whether answer `n` may still be used.
 */
export function createLatestOnly() {
  let latest = 0;
  return {
    next: () => ++latest,
    bump: () => {
      latest++;
    },
    isCurrent: (n: number) => n === latest,
  };
}
