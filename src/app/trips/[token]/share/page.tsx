import type { Metadata } from "next";
import { DevStubPage } from "@/components/dev-stub-page";

export const metadata: Metadata = {
  title: "Share · Let's Go?",
  robots: { index: false, follow: false },
};

// Placeholder: the real Share tab is the share-link task (REQ-4.2).
export default function Page() {
  return <DevStubPage title="Share" image="/images/scenery-share.jpg" />;
}
