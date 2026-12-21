import type { Metadata } from "next";
import { TripFormScreen } from "@/components/trip-form/trip-form-screen";

export const metadata: Metadata = { title: "Create your trip · Let's Go?" };

// Create trip (REQ-1.4). This static folder wins over /trips/[token], so "new" is never read as a token.
export default function Page() {
  return <TripFormScreen />;
}
