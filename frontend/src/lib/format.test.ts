import { describe, expect, it } from "vitest";
import { formatDateTime, formatPrice, fromDateTimeLocalValue, toDateTimeLocalValue } from "./format";

describe("formatPrice", () => {
  it("formats rupees with Indian digit grouping and two decimals", () => {
    expect(formatPrice(1499.5)).toBe("₹1,499.50");
    expect(formatPrice(1234567)).toBe("₹12,34,567.00");
  });

  it("shows free events as Free", () => {
    expect(formatPrice(0)).toBe("Free");
  });
});

describe("formatDateTime", () => {
  it("renders date and time in the requested time zone", () => {
    const text = formatDateTime("2030-03-01T14:00:00Z", "Asia/Kolkata");

    expect(text).toContain("2030");
    expect(text).toMatch(/7:30\s?pm/i);
  });
});

describe("datetime-local conversion", () => {
  it("round-trips an instant through the local input format", () => {
    const iso = "2030-03-01T14:00:00.000Z";

    expect(fromDateTimeLocalValue(toDateTimeLocalValue(iso))).toBe(iso);
  });

  it("produces the yyyy-MM-ddTHH:mm shape that datetime-local inputs expect", () => {
    expect(toDateTimeLocalValue("2030-03-01T14:00:00Z")).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
  });

  it("returns an empty string for an empty input", () => {
    expect(fromDateTimeLocalValue("")).toBe("");
  });
});
