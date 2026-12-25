import Link from "next/link";
import { landingTexts } from "@/app/landing-texts";

// Footer for every page (REQ-1.1): links to the privacy notice (REQ-4.3) and the system dashboard
// (REQ-5.2, owner only: the page asks for the owner key).
export function SiteFooter() {
  return (
    <footer className="border-t border-white/10 bg-[#07111f] px-5 py-4 text-sm font-medium text-white">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between">
        <span>{landingTexts.brand}</span>
        <div className="flex items-center gap-5">
          <Link
            href="/privacy"
            className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-white"
          >
            {landingTexts.privacyLink}
          </Link>
          <Link
            href="/system"
            className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-white"
          >
            {landingTexts.systemLink}
          </Link>
        </div>
      </div>
    </footer>
  );
}
