import { CalendarDays, Car, Trash2, Users } from "lucide-react";
import type { ComponentType, ReactNode } from "react";
import { transportLabel } from "@/lib/transportLabels";
import {
  describeDeletion,
  describeGroup,
  formatTripDates,
} from "@/lib/tripOverview";
import type { GetTripResponse } from "@/shared/tripApi";

function Row({
  icon: Icon,
  children,
}: {
  icon: ComponentType<{ className?: string }>;
  children: ReactNode;
}) {
  return (
    <li className="flex items-start gap-3">
      <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-teal-300" />
      <span>{children}</span>
    </li>
  );
}

/** Destination, dates, group, transport and deletion date (REQ-1.5). */
export function TripSummary({ data }: { data: GetTripResponse }) {
  const { trip, deleteAfter } = data;
  return (
    <section className="rounded-3xl border border-white/10 bg-white/10 p-6 backdrop-blur">
      <h1 className="text-2xl font-bold">{trip.destination.name}</h1>
      <ul className="mt-4 flex flex-col gap-2 text-white/90">
        <Row icon={CalendarDays}>
          {formatTripDates(trip.startDate, trip.endDate)}
        </Row>
        <Row icon={Users}>{describeGroup(trip.group)}</Row>
        <Row icon={Car}>{transportLabel(trip.transport)}</Row>
        <Row icon={Trash2}>{describeDeletion(deleteAfter)}</Row>
      </ul>
    </section>
  );
}
