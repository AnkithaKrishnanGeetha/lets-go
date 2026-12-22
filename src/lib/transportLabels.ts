import type { Transport } from "@/shared/common";

/** The wording for each transport option, shared by the Create trip form and the trip overview. */
export const TRANSPORT_OPTIONS: { value: Transport; label: string }[] = [
  { value: "walking_public_transport", label: "Walking and public transport" },
  { value: "car", label: "Car" },
];

export function transportLabel(transport: Transport): string {
  return TRANSPORT_OPTIONS.find((option) => option.value === transport)!.label;
}
