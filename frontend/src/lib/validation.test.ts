import { describe, expect, it } from "vitest";
import type { EventInput } from "../api/types";
import {
  validateEventInput,
  validateRegistration,
  validateSearchFilters,
  validateSeatsToAdd,
  validateTicketCount,
} from "./validation";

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

describe("validateSeatsToAdd", () => {
  it.each(["1", "50", "1000000"])("accepts %s", (value) => {
    expect(validateSeatsToAdd(value)).toBeNull();
  });

  it.each(["", "0", "-5", "2.5", "abc", "1000001"])("rejects %j", (value) => {
    expect(validateSeatsToAdd(value)).toBe("Enter a whole number from 1 to 1,000,000");
  });
});

describe("validateRegistration", () => {
  const valid = { name: "Ann", email: "ann@example.com", password: "Str0ng!Pass" };

  it("accepts a complete form", () => {
    expect(validateRegistration(valid)).toEqual({});
  });

  it("reports every problem at once", () => {
    expect(validateRegistration({ name: " ", email: "nope", password: "short" })).toEqual({
      name: "Enter your name",
      email: "Enter a valid email address",
      password: "Password must be at least 8 characters",
    });
  });
});

describe("validateSearchFilters", () => {
  const empty = { minPrice: "", maxPrice: "", dateFrom: "", dateTo: "" };

  it("accepts empty and consistent filters", () => {
    expect(validateSearchFilters(empty)).toEqual({});
    expect(validateSearchFilters({ ...empty, minPrice: "100", maxPrice: "100" })).toEqual({});
    expect(validateSearchFilters({ ...empty, dateFrom: "2030-01-01", dateTo: "2030-01-01" })).toEqual({});
  });

  it("rejects an inverted price or date range", () => {
    expect(validateSearchFilters({ ...empty, minPrice: "500", maxPrice: "100" }).price).toBe(
      "Min price cannot exceed max price",
    );
    expect(validateSearchFilters({ ...empty, dateFrom: "2030-02-01", dateTo: "2030-01-01" }).dates).toBe(
      "From date cannot be after to date",
    );
  });
});
