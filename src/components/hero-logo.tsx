import type { CSSProperties } from "react";
import Image from "next/image";
import { landingTexts } from "@/app/landing-texts";

const TRAIN = "/images/hero-steam-train.webp";
const SIZES = "(min-width: 768px) 420px, 280px";

// Fades every edge of a slice into the page, so the photo does not look like a pasted rectangle.
// The two gradients (sideways and up/down) are combined with "intersect".
function softEdges(side: number, top: number, bottom: number): CSSProperties {
  const sideways = `linear-gradient(to right, transparent, black ${side}%, black ${100 - side}%, transparent)`;
  const upDown = `linear-gradient(to bottom, transparent, black ${top}%, black ${100 - bottom}%, transparent)`;
  return {
    maskImage: `${sideways}, ${upDown}`,
    maskComposite: "intersect",
    WebkitMaskImage: `${sideways}, ${upDown}`,
    WebkitMaskComposite: "source-in",
  };
}

// The "Let's Go?" logo is built from one train photo in two slices with the wordmark between:
// the smoke (top 34% of the photo) above the text and the locomotive (the rest) below it.
// Both slices use the same file, so the logo stays sharp and the text never covers the train.
export function HeroLogo() {
  return (
    <div
      role="img"
      aria-label={landingTexts.brand}
      className="w-[280px] md:w-[420px]"
    >
      <div
        aria-hidden
        className="relative aspect-[5.2/1] overflow-hidden"
        style={softEdges(18, 30, 45)}
      >
        <Image
          src={TRAIN}
          alt=""
          fill
          priority
          sizes={SIZES}
          className="object-cover object-top"
        />
      </div>
      <p
        aria-hidden
        className="-my-1 text-center text-5xl font-extrabold tracking-tight text-white md:text-7xl"
      >
        {landingTexts.brand.slice(0, -1)}
        <span className="text-teal-300">?</span>
      </p>
      <div
        aria-hidden
        className="relative aspect-[3/1] overflow-hidden"
        style={softEdges(7, 25, 25)}
      >
        <Image
          src={TRAIN}
          alt=""
          fill
          sizes={SIZES}
          className="object-cover object-[50%_83%]"
        />
      </div>
    </div>
  );
}
