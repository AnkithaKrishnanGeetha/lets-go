import Image from "next/image";

/** Decorative photo behind a trip page; the gradient keeps the text readable. */
export function TripScenery({ src }: { src: string }) {
  return (
    <>
      <Image
        src={src}
        alt=""
        fill
        priority
        sizes="100vw"
        className="object-cover"
      />
      <div
        aria-hidden
        className="absolute inset-0 bg-gradient-to-b from-[#0a1a30]/50 via-[#0a1a30]/30 to-[#07111f]/70"
      />
    </>
  );
}
