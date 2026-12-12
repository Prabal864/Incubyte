import { describe, expect, it } from "vitest";
import type { EventInput } from "../api/types";
import { validateEventInput, validateTicketCount } from "./validation";

describe("validateTicketCount", () => {
  it.each(["1", "5", 10])("accepts %s within the available seats", (value) => {
    expect(validateTicketCount(value, 10)).toBeNull();
  });

  it.each([
    ["", "Enter the number of tickets"],
    ["0", "Choose at least 1 ticket"],
    ["-2", "Choose at least 1 ticket"],
    ["2.5", "Tickets must be a whole number"],
    ["abc", "Tickets must be a whole number"],
    ["11", "Only 10 seats available"],
  ])("rejects %j with a clear message", (value, message) => {
    expect(validateTicketCount(value, 10)).toBe(message);
  });

  it("uses singular wording for a single remaining seat", () => {
    expect(validateTicketCount("2", 1)).toBe("Only 1 seat available");
  });
});

describe("validateEventInput", () => {
  const now = new Date("2030-01-15T12:00:00Z");
  const valid: EventInput = {
    code: "ROCK-2030",
    name: "Rock Night",
    venue: "Arena",
    category: "concert",
    startsAt: "2030-03-01T14:00:00.000Z",
    ticketPrice: "1499.50",
    seatsAvailable: 100,
  };

  it("returns no errors for a valid event", () => {
    expect(validateEventInput(valid, now)).toEqual({});
  });

  it("flags every invalid field", () => {
    const errors = validateEventInput(
      { ...valid, code: "has spaces", name: " ", venue: "", ticketPrice: "-1", seatsAvailable: -1 },
      now,
    );

    expect(Object.keys(errors).sort()).toEqual(["code", "name", "seatsAvailable", "ticketPrice", "venue"]);
  });

  it("rejects an event that starts in the past or has no start", () => {
    expect(validateEventInput({ ...valid, startsAt: "2030-01-01T00:00:00.000Z" }, now).startsAt).toBe(
      "Start time must be in the future",
    );
    expect(validateEventInput({ ...valid, startsAt: "" }, now).startsAt).toBe("Choose a start time");
  });

  it("rejects prices with more than two decimals", () => {
    expect(validateEventInput({ ...valid, ticketPrice: "10.999" }, now).ticketPrice).toBe(
      "Price can have at most 2 decimals",
    );
  });

  it("can skip the future check when editing an event that already started", () => {
    const errors = validateEventInput({ ...valid, startsAt: "2030-01-01T00:00:00.000Z" }, now, {
      requireFutureStart: false,
    });

    expect(errors.startsAt).toBeUndefined();
  });
});
