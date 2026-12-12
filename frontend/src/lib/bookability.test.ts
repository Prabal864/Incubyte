import { describe, expect, it } from "vitest";
import type { EventItem } from "../api/types";
import { getBookability } from "./bookability";

const NOW = new Date("2030-01-15T12:00:00Z");

function event(overrides: Partial<EventItem> = {}): EventItem {
  return {
    id: 1,
    code: "ROCK",
    name: "Rock Night",
    venue: "Arena",
    category: "concert",
    startsAt: "2030-02-01T18:00:00Z",
    ticketPrice: 1500,
    seatsAvailable: 10,
    ...overrides,
  };
}

describe("getBookability", () => {
  it("allows booking an upcoming event with seats", () => {
    expect(getBookability(event(), NOW)).toEqual({ canBook: true });
  });

  it("disables booking when sold out", () => {
    expect(getBookability(event({ seatsAvailable: 0 }), NOW)).toEqual({
      canBook: false,
      reason: "Sold out",
    });
  });

  it("disables booking once the event has started", () => {
    expect(getBookability(event({ startsAt: "2030-01-15T11:59:00Z" }), NOW)).toEqual({
      canBook: false,
      reason: "Already started",
    });
  });

  it("treats the exact start instant as started", () => {
    expect(getBookability(event({ startsAt: NOW.toISOString() }), NOW).canBook).toBe(false);
  });

  it("reports 'Already started' ahead of 'Sold out' when both apply", () => {
    const result = getBookability(event({ seatsAvailable: 0, startsAt: "2030-01-01T00:00:00Z" }), NOW);

    expect(result.reason).toBe("Already started");
  });
});
