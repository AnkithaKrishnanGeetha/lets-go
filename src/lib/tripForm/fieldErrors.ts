/** One message per form field. Keys: "destination", "startDate", "endDate", "adults", "childAges.2",
 *  "transport", "activities.0.day" / ".time" / ".name" / ".place". */
export type FieldErrors = Record<string, string>;

/**
 * Turns the path of a schema issue ("group.childrenAges.2") into the key of the form field that
 * shows it ("childAges.2"). Returns null for a path that has no field in the form.
 */
export function fieldKeyForPath(path: string): string | null {
  if (path === "destination" || path.startsWith("destination.")) {
    return "destination";
  }
  if (path === "startDate" || path === "endDate" || path === "transport") {
    return path;
  }
  // The group's total (more than 10 people) is shown at the adults box.
  if (
    path === "group" ||
    path === "group.adults" ||
    path === "group.childrenAges"
  ) {
    return "adults";
  }
  const child = /^group\.childrenAges\.(\d+)$/.exec(path);
  if (child) return `childAges.${child[1]}`;
  const activity = /^activities\.(\d+)\.(day|time|name|place)(\.|$)/.exec(path);
  if (activity) return `activities.${activity[1]}.${activity[2]}`;
  return null;
}

export type PathIssue = { path: string; message: string };

/**
 * Sorts issues into field errors (first message per field wins) and the messages of issues that
 * belong to no field, which the form shows as one general message.
 */
export function sortIssues(issues: PathIssue[]): {
  fieldErrors: FieldErrors;
  unmatched: string[];
} {
  const fieldErrors: FieldErrors = {};
  const unmatched: string[] = [];
  for (const issue of issues) {
    const key = fieldKeyForPath(issue.path);
    if (key === null) unmatched.push(issue.message);
    else if (!(key in fieldErrors)) fieldErrors[key] = issue.message;
  }
  return { fieldErrors, unmatched };
}

/**
 * Moves activity messages back to the form's rows when the check or save ran on fewer activities
 * than the form shows (Edit trip leaves out the activities on removed days): "activities.1.name"
 * of the checked list becomes the key of the same activity's row in the form, found by its `key`.
 * Other messages stay as they are; a message for an activity the form doesn't show is dropped.
 */
export function remapActivityErrors(
  errors: FieldErrors,
  checkedKeys: number[],
  formKeys: number[],
): FieldErrors {
  const remapped: FieldErrors = {};
  for (const [field, message] of Object.entries(errors)) {
    const match = /^activities\.(\d+)\.(.+)$/.exec(field);
    if (!match) {
      remapped[field] = message;
      continue;
    }
    const row = formKeys.indexOf(checkedKeys[Number(match[1])]);
    if (row !== -1) remapped[`activities.${row}.${match[2]}`] = message;
  }
  return remapped;
}
