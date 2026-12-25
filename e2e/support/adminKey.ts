import { createHash } from "node:crypto";

/**
 * A fake owner key for the browser tests only (REQ-5.2). playwright.config.ts gives the test server
 * its hash as ADMIN_KEY_HASH, so the real key is never needed for testing.
 */
export const E2E_ADMIN_KEY = "e2e-fake-owner-key-" + "e".repeat(40);

export const E2E_ADMIN_KEY_HASH = createHash("sha256")
  .update(E2E_ADMIN_KEY)
  .digest("hex");
