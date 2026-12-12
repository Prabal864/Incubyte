import type { EventItem } from "../api/types";

export type Bookability =
  | { canBook: true; reason?: undefined }
  | { canBook: false; reason: "Sold out" | "Already started" };

/** Mirrors the server's rules so the Book button is disabled before the user can hit an error. */
export function getBookability(event: Pick<EventItem, "startsAt" | "seatsAvailable">, now: Date): Bookability {
  if (new Date(event.startsAt).getTime() <= now.getTime()) {
    return { canBook: false, reason: "Already started" };
  }
  if (event.seatsAvailable <= 0) {
    return { canBook: false, reason: "Sold out" };
  }
  return { canBook: true };
}
