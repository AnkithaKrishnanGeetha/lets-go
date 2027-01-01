// Where a trip lives in the browser, and the links built from it. One place, so the owner link
// (and later the share link) cannot drift apart. These links never carry ?saved=1.

/** Path of the owner's trip page. */
export function ownerTripPath(ownerToken: string): string {
  return `/trips/${encodeURIComponent(ownerToken)}`;
}

/** Full owner link for the address the user is on (works on localhost, previews and production). */
export function ownerTripLink(origin: string, ownerToken: string): string {
  return `${origin}${ownerTripPath(ownerToken)}`;
}

/** Where the form sends the owner after saving: the trip page with the "Trip saved" dialog open. */
export function savedTripPath(ownerToken: string): string {
  return `${ownerTripPath(ownerToken)}?saved=1`;
}

/** True when the page was opened right after saving (?saved=1). */
export function isSavedFlag(value: string | string[] | undefined): boolean {
  return value === "1";
}

/** "Email it to me": opens the user's own email app with the owner link in it. */
export function mailtoLink(link: string): string {
  const subject = encodeURIComponent("My Let's Go? trip");
  const body = encodeURIComponent(
    `Here is the link to my trip. Keep it safe: it's the only way back to the trip.\n\n${link}\n`,
  );
  return `mailto:?subject=${subject}&body=${body}`;
}

/** Path of the Edit trip screen (REQ-1.6). */
export function editTripPath(ownerToken: string): string {
  return `${ownerTripPath(ownerToken)}/edit`;
}

/** Path of one day of the trip (the daily view, REQ-3.1). */
export function dayPath(ownerToken: string, isoDate: string): string {
  return `${ownerTripPath(ownerToken)}/day/${isoDate}`;
}
