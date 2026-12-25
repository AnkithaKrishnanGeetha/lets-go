import type { Metadata } from "next";
import { SystemDashboard } from "@/components/system/system-dashboard";

export const metadata: Metadata = {
  title: "System · Let's Go?",
  robots: { index: false, follow: false },
};

// System dashboard (REQ-5.2): owner only, behind the owner key. No tab bar.
export default function Page() {
  return <SystemDashboard />;
}
