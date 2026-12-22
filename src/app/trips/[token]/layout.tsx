import type { ReactNode } from "react";
import { TripArea } from "@/components/trip-area";

// Shared by every page of a trip (Trip, day, Share, Settings): loading the trip and the tab bar.
// /trips/new is a sibling folder, so the Create trip screen has no tab bar (REQ-1.7).
export default async function Layout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return <TripArea token={token}>{children}</TripArea>;
}
