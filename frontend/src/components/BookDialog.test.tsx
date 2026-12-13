import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../api/client";
import { bookingsApi } from "../api/endpoints";
import { makeBooking, makeEvent } from "../test/fixtures";
import { BookDialog } from "./BookDialog";

vi.mock("../api/endpoints", async () => (await import("../test/mockApi")).createEndpointsMock());

const event = makeEvent({ ticketPrice: 1500, seatsAvailable: 10 });

function setup() {
  const onClose = vi.fn();
  const onBooked = vi.fn();
  render(<BookDialog event={event} onClose={onClose} onBooked={onBooked} />);
  return { onClose, onBooked };
}

async function enterTickets(value: string) {
  const input = screen.getByLabelText("Number of tickets");
  await userEvent.clear(input);
  await userEvent.type(input, value);
}

beforeEach(() => {
  vi.mocked(bookingsApi.book).mockReset();
});

describe("BookDialog", () => {
  it("steps the ticket count with the plus and minus buttons within the seats available", async () => {
    setup();
    const input = screen.getByLabelText("Number of tickets");

    expect(screen.getByRole("button", { name: "Fewer tickets" })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "More tickets" }));
    await userEvent.click(screen.getByRole("button", { name: "More tickets" }));
    expect(input).toHaveValue(3);
    expect(screen.getByTestId("total")).toHaveTextContent("₹4,500.00");

    await userEvent.click(screen.getByRole("button", { name: "Fewer tickets" }));
    expect(input).toHaveValue(2);

    await enterTickets("10");
    expect(screen.getByRole("button", { name: "More tickets" })).toBeDisabled();
  });

  it("starts with one ticket and shows the running total", async () => {
    setup();

    expect(screen.getByRole("dialog", { name: "Book tickets for Rock Night" })).toBeInTheDocument();
    expect(screen.getByLabelText("Number of tickets")).toHaveValue(1);
    expect(screen.getByText("₹1,500.00", { selector: "[data-testid=total]" })).toBeInTheDocument();

    await enterTickets("3");

    expect(screen.getByTestId("total")).toHaveTextContent("₹4,500.00");
  });

  it.each([
    ["0", "Choose at least 1 ticket"],
    ["2.5", "Tickets must be a whole number"],
    ["11", "Only 10 seats available"],
  ])("rejects %s without calling the API", async (value, message) => {
    setup();

    await enterTickets(value);
    await userEvent.click(screen.getByRole("button", { name: "Confirm booking" }));

    expect(screen.getByRole("alert")).toHaveTextContent(message);
    expect(bookingsApi.book).not.toHaveBeenCalled();
  });

  it("books the chosen number of tickets and reports the result", async () => {
    const booking = makeBooking({ tickets: 3 });
    vi.mocked(bookingsApi.book).mockResolvedValue(booking);
    const { onBooked } = setup();

    await enterTickets("3");
    await userEvent.click(screen.getByRole("button", { name: "Confirm booking" }));

    await waitFor(() => expect(onBooked).toHaveBeenCalledWith(booking));
    expect(bookingsApi.book).toHaveBeenCalledWith(event.id, 3);
  });

  it("stays open and shows the server's reason when the booking is rejected", async () => {
    vi.mocked(bookingsApi.book).mockRejectedValue(new ApiError(409, "CONFLICT", "Only 1 seat available"));
    const { onBooked } = setup();

    await userEvent.click(screen.getByRole("button", { name: "Confirm booking" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Only 1 seat available");
    expect(onBooked).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Confirm booking" })).toBeEnabled();
  });

  it("prevents double submission while the request is in flight", async () => {
    let finish: (value: ReturnType<typeof makeBooking>) => void = () => {};
    vi.mocked(bookingsApi.book).mockReturnValue(new Promise((resolve) => (finish = resolve)));
    setup();

    await userEvent.click(screen.getByRole("button", { name: "Confirm booking" }));

    expect(screen.getByRole("button", { name: "Booking…" })).toBeDisabled();
    finish(makeBooking());
  });

  it("closes without booking when cancelled", async () => {
    const { onClose } = setup();

    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(onClose).toHaveBeenCalled();
    expect(bookingsApi.book).not.toHaveBeenCalled();
  });
});
