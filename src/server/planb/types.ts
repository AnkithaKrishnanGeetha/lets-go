import "server-only";
import type { Candidate } from "@/shared/candidate";
import type { LatLng, Transport } from "@/shared/common";
import type { Option } from "@/shared/option";
import type { Situation } from "@/shared/situation";

/** What the Plan B engine needs from the data providers (places, routes, weather). */
export type PlanBProviders = {
  findCandidates(situation: Situation): Promise<Candidate[]>;
  /** One call for all candidates (route matrix). Travel minutes by place ID; a missing ID means no route. */
  getTravelMinutes(
    origin: LatLng,
    candidates: Candidate[],
    transport: Transport,
  ): Promise<Map<string, number>>;
  /** null = "Weather unavailable". */
  getWeatherNow(
    location: LatLng,
    day: string,
    time: string,
  ): Promise<Option["weather"]>;
};
