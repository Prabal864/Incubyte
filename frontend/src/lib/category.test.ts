import { describe, expect, it } from "vitest";
import { categoryStyle, stubDate } from "./category";

describe("categoryStyle", () => {
  it("gives each known category its own colour", () => {
    expect(categoryStyle("concert").block).not.toBe(categoryStyle("sports").block);
  });

  it("falls back to the neutral style for unknown categories", () => {
    expect(categoryStyle("unknown")).toBe(categoryStyle("other"));
  });
});

describe("stubDate", () => {
  it("returns a zero-padded day and an upper-case short month", () => {
    const { day, month } = stubDate("2099-03-05T12:00:00");
    expect(day).toBe("05");
    expect(month).toBe("MAR");
  });
});
