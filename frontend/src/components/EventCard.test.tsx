import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { makeEvent } from "../test/fixtures";
import { EventCard } from "./EventCard";

const NOW = new Date("2030-01-15T12:00:00Z");

describe("EventCard", () => {
  it("shows the event's details", () => {
    render(<EventCard event={makeEvent({ startsAt: "2030-02-01T18:00:00Z" })} now={NOW} onBook={vi.fn()} />);

    expect(screen.getByRole("heading", { name: "Rock Night" })).toBeInTheDocument();
    expect(screen.getByText("Delhi Arena")).toBeInTheDocument();
    expect(screen.getByText("concert")).toBeInTheDocument();
    expect(screen.getByText("₹1,500.00")).toBeInTheDocument();
    expect(screen.getByText("10 seats left")).toBeInTheDocument();
  });

  it("uses singular wording for the last seat", () => {
    render(<EventCard event={makeEvent({ seatsAvailable: 1 })} now={NOW} onBook={vi.fn()} />);

    expect(screen.getByText("1 seat left")).toBeInTheDocument();
  });

  it("lets the user start a booking when tickets are available", async () => {
    const onBook = vi.fn();
    const event = makeEvent({ startsAt: "2030-02-01T18:00:00Z" });
    render(<EventCard event={event} now={NOW} onBook={onBook} />);

    await userEvent.click(screen.getByRole("button", { name: "Book tickets" }));

    expect(onBook).toHaveBeenCalledWith(event);
  });

  it("disables the button when the event is sold out", () => {
    render(<EventCard event={makeEvent({ seatsAvailable: 0, startsAt: "2030-02-01T18:00:00Z" })} now={NOW} onBook={vi.fn()} />);

    expect(screen.getByRole("button", { name: "Sold out" })).toBeDisabled();
  });

  it("disables the button once the event has started", () => {
    render(<EventCard event={makeEvent({ startsAt: "2030-01-15T11:00:00Z" })} now={NOW} onBook={vi.fn()} />);

    expect(screen.getByRole("button", { name: "Already started" })).toBeDisabled();
  });
});
