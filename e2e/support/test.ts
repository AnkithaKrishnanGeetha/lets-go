import { test as base } from "@playwright/test";

// The same `test`, with the Next.js dev badge (the round "N" in the corner, only there in
// `next dev`) hidden: it sits on top of the Today tab and would block clicks.
export const test = base.extend({
  context: async ({ context }, run) => {
    await context.addInitScript(() => {
      document.addEventListener("DOMContentLoaded", () => {
        const style = document.createElement("style");
        style.textContent = "nextjs-portal { display: none !important; }";
        document.head.appendChild(style);
      });
    });
    await run(context);
  },
});
export { expect } from "@playwright/test";
