import type { Metadata } from "next";
import { EditTripScreen } from "@/components/trip-form/edit-trip-screen";

export const metadata: Metadata = {
  title: "Edit trip · Let's Go?",
  robots: { index: false, follow: false },
};

// Edit trip (REQ-1.6). The layout loads the trip; TripArea leaves out the tab bar on this page.
export default function Page() {
  return <EditTripScreen />;
}
