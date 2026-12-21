import Link from "next/link";
import { landingTexts } from "@/app/landing-texts";

// Top bar on every page: the "Let's Go?" wordmark (teal question mark) links to the landing page.
export function SiteHeader() {
  return (
    <header className="border-b border-white/10 bg-[#0a1a30] px-5">
      <div className="mx-auto flex w-full max-w-5xl items-center">
        <Link
          href="/"
          aria-label={landingTexts.brand}
          className="inline-flex min-h-14 items-center text-xl font-bold tracking-tight text-white"
        >
          {landingTexts.brand.slice(0, -1)}
          <span className="text-teal-300">?</span>
        </Link>
      </div>
    </header>
  );
}
