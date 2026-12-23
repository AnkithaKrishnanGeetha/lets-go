import Image from "next/image";
import Link from "next/link";
import { CloudRain, ClipboardList, Sparkles, Umbrella } from "lucide-react";
import { HeroLogo } from "@/components/hero-logo";
import { landingTexts } from "./landing-texts";

// Icons for the 3 steps, in the same order as landingTexts.steps.
const stepIcons = [ClipboardList, Sparkles, CloudRain];

// Landing page (REQ-1.1): static content, no data loading, no tab bar.
export default function Home() {
  return (
    <div className="relative flex flex-1 flex-col overflow-hidden bg-[#07111f] text-white">
      {/* Decorative background photo; the gradient keeps the text readable. */}
      <Image
        src="/images/hero-misty-railway.webp"
        alt=""
        fill
        priority
        sizes="100vw"
        className="object-cover object-right opacity-70"
      />
      <div
        aria-hidden
        className="absolute inset-0 bg-gradient-to-b from-[#0a1a30]/40 via-[#0a1a30]/70 to-[#07111f]"
      />
      <main className="relative mx-auto w-full max-w-5xl px-5 pb-16 pt-6 md:pb-24">
        <HeroLogo />
        <p className="mt-6 flex items-center gap-2 text-sm font-medium text-teal-300">
          <Umbrella aria-hidden className="size-4" />
          {landingTexts.umbrellaLine}
        </p>
        <h1 className="mt-1 max-w-2xl text-base font-medium text-white md:text-xl">
          {landingTexts.headline}
        </h1>
        <Link
          href="/trips/new"
          className="mt-8 inline-flex min-h-12 w-full items-center justify-center rounded-full bg-teal-700 px-8 text-base font-semibold text-white transition-colors hover:bg-teal-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-300 md:w-auto"
        >
          {landingTexts.startButton}
        </Link>
        <p className="mt-3 max-w-md text-sm font-medium text-white">
          {landingTexts.privacyNote}
        </p>

        <section aria-labelledby="how-it-works" className="mt-16 md:mt-24">
          <h2 id="how-it-works" className="text-lg font-semibold text-white">
            {landingTexts.howItWorks}
          </h2>
          <ol className="mt-6 grid gap-8 md:grid-cols-3">
            {landingTexts.steps.map((step, index) => {
              const Icon = stepIcons[index];
              return (
                <li key={step.title} className="flex gap-4">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-white/15 text-teal-300">
                    <Icon aria-hidden className="size-5" />
                  </span>
                  <div>
                    <p className="text-xs font-semibold text-slate-100">
                      {landingTexts.stepLabel} {index + 1}
                    </p>
                    <h3 className="text-lg font-semibold">{step.title}</h3>
                    <p className="mt-1 text-white">{step.description}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      </main>
    </div>
  );
}
