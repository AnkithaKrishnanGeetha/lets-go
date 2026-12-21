import { ApiClientError } from "@/lib/apiClient";
import { sortIssues, type FieldErrors } from "./fieldErrors";
import { formMessages } from "./messages";

export type SaveFailure = { fieldErrors: FieldErrors; formError: string };

// The form has no box that could show these, so they go to the general message.
const NO_INPUT_FIELDS = ["transport"];

/**
 * What to show when saving failed. The server is the final check, so a 400 with field messages
 * is put on the same fields as the form's own errors. Everything else (no connection, a server
 * error, anything unexpected) gives one general message; what the user typed is always kept.
 * Server text that belongs to no field is never shown as it is (it can be technical wording).
 */
export function describeSaveError(error: unknown): SaveFailure {
  if (
    error instanceof ApiClientError &&
    error.status === 400 &&
    error.issues.length > 0
  ) {
    const { fieldErrors, unmatched } = sortIssues(error.issues);
    const shown: FieldErrors = {};
    let needsGeneral = unmatched.length > 0;
    for (const [key, message] of Object.entries(fieldErrors)) {
      if (NO_INPUT_FIELDS.includes(key)) needsGeneral = true;
      else shown[key] = message;
    }
    if (Object.keys(shown).length > 0 || needsGeneral) {
      return {
        fieldErrors: shown,
        // Field messages show at their fields; only what has no field needs the general message.
        formError: needsGeneral ? formMessages.saveFailed : "",
      };
    }
  }
  return { fieldErrors: {}, formError: formMessages.saveFailed };
}
