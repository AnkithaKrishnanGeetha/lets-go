import type { Metadata } from "next";
import { TripPage } from "@/components/trip-page";
import { isSavedFlag } from "@/lib/tripLinks";

// Trip pages are private: no search engine indexing (REQ-4.1). The Referrer-Policy header is set
// for /trips/* in next.config.ts.
export const metadata: Metadata = {
  title: "Your trip · Let's Go?",
  robots: { index: false, follow: false },
};

export default async function Page({
  searchParams,
}: PageProps<"/trips/[token]">) {
  const { saved } = await searchParams;
  // The layout loads the trip from the token; the page only needs the ?saved flag.
  return <TripPage saved={isSavedFlag(saved)} />;
}
