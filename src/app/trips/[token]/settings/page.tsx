import type { Metadata } from "next";
import { DevStubPage } from "@/components/dev-stub-page";

export const metadata: Metadata = {
  title: "Settings · Let's Go?",
  robots: { index: false, follow: false },
};

// Placeholder: the real Settings tab is the deletion task (REQ-4.4, 4.5).
export default function Page() {
  return <DevStubPage title="Settings" image="/images/scenery-settings.jpg" />;
}
