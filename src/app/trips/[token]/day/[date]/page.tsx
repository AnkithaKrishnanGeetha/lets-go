import type { Metadata } from "next";
import { DayPage } from "@/components/day-page";

// Trip pages are private: no search engine indexing (REQ-4.1). The Referrer-Policy header is set
// for /trips/* in next.config.ts.
export const metadata: Metadata = {
  title: "Your day · Let's Go?",
  robots: { index: false, follow: false },
};

export default async function Page({
  params,
}: PageProps<"/trips/[token]/day/[date]">) {
  const { date } = await params;
  // The layout loads the trip from the token; the page only needs the date.
  return <DayPage date={date} />;
}
