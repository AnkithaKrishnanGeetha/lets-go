import "server-only";
import { z } from "zod";
import { log } from "@/server/logging/log";
import { ProviderError } from "./providerError";

const keySchema = z.string().trim().min(1);

/** The Google API key, read from the server environment. The only place that reads it. */
export function getGoogleApiKey(): string {
  const parsed = keySchema.safeParse(process.env.GOOGLE_MAPS_API_KEY);
  if (!parsed.success) {
    log("error", "config.missing", {
      file: "providers/googleConfig.ts",
      function: "getGoogleApiKey",
      errorCode: "google_key_missing",
    });
    throw new ProviderError(
      "google_key_missing",
      "GOOGLE_MAPS_API_KEY is not set. Add it to .env.local (see .env.example).",
    );
  }
  return parsed.data;
}
