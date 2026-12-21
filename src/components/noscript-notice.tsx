import { landingTexts } from "@/app/landing-texts";

// Shown only when JavaScript is switched off (REQ-1.1 edge case).
export function NoscriptNotice() {
  return (
    <noscript>
      <p className="bg-amber-100 px-5 py-3 text-center text-sm text-amber-900">
        {landingTexts.noscript}
      </p>
    </noscript>
  );
}
