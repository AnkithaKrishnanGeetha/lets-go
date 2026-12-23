import Link from "next/link";
import { landingTexts } from "@/app/landing-texts";

// Footer for every page (REQ-1.1): a link to the privacy notice (REQ-4.3).
export function SiteFooter() {
  return (
    <footer className="border-t border-white/10 bg-[#07111f] px-5 py-4 text-sm font-medium text-white">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between">
        <span>{landingTexts.brand}</span>
        <Link
          href="/privacy"
          className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-white"
        >
          {landingTexts.privacyLink}
        </Link>
      </div>
    </footer>
  );
}
