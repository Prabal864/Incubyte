import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../api/client";
import { bookingsApi } from "../api/endpoints";
import { makeBooking } from "../test/fixtures";
import { renderWithProviders } from "../test/utils";
import { MyBookingsPage } from "./MyBookingsPage";

vi.mock("../api/endpoints", async () => (await import("../test/mockApi")).createEndpointsMock());

const upcoming = makeBooking({ id: 1 });
const cancelled = makeBooking({
  id: 2,
  status: "cancelled",
  cancelledAt: "2030-01-16T09:00:00Z",
  cancellable: false,
  event: { ...makeBooking().event, id: 2, name: "Jazz Evening", code: "JAZZ" },
});
const started = makeBooking({
  id: 3,
  cancellable: false,
  event: { ...makeBooking().event, id: 3, name: "Old Gig", code: "OLD", startsAt: "2000-01-01T00:00:00Z" },
});

beforeEach(() => {
  vi.mocked(bookingsApi.mine).mockReset();
  vi.mocked(bookingsApi.cancel).mockReset();
  vi.mocked(bookingsApi.mine).mockResolvedValue([upcoming, cancelled, started]);
});

describe("MyBookingsPage", () => {
  it("lists bookings with their status, tickets and total", async () => {
    renderWithProviders(<MyBookingsPage />);

    expect(await screen.findByRole("heading", { name: "Rock Night" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Jazz Evening" })).toBeInTheDocument();
    expect(screen.getAllByText("2 tickets")).toHaveLength(3);
    expect(screen.getAllByText("₹3,000.00")).toHaveLength(3);
    expect(screen.getByText("Cancelled")).toBeInTheDocument();
    expect(screen.getAllByText("Confirmed")).toHaveLength(2);
  });

  it("offers Cancel only on bookings that can still be cancelled", async () => {
    renderWithProviders(<MyBookingsPage />);
    await screen.findByRole("heading", { name: "Rock Night" });

    expect(screen.getAllByRole("button", { name: "Cancel booking" })).toHaveLength(1);
    expect(screen.getByText("Event has started")).toBeInTheDocument();
  });

  it("asks for confirmation, cancels and refreshes", async () => {
    vi.mocked(bookingsApi.cancel).mockResolvedValue({ ...upcoming, status: "cancelled", cancellable: false });
    renderWithProviders(<MyBookingsPage />);

    await userEvent.click(await screen.findByRole("button", { name: "Cancel booking" }));
    const dialog = screen.getByRole("alertdialog", { name: "Cancel this booking?" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Yes, cancel booking" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Booking cancelled");
    expect(bookingsApi.cancel).toHaveBeenCalledWith(1);
    expect(bookingsApi.mine).toHaveBeenCalledTimes(2);
  });

  it("keeps the booking when the user backs out of the confirmation", async () => {
    renderWithProviders(<MyBookingsPage />);

    await userEvent.click(await screen.findByRole("button", { name: "Cancel booking" }));
    await userEvent.click(screen.getByRole("button", { name: "Keep booking" }));

    expect(bookingsApi.cancel).not.toHaveBeenCalled();
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it("shows why a cancellation was refused", async () => {
    vi.mocked(bookingsApi.cancel).mockRejectedValue(new ApiError(409, "CONFLICT", "Booking is already cancelled"));
    renderWithProviders(<MyBookingsPage />);

    await userEvent.click(await screen.findByRole("button", { name: "Cancel booking" }));
    await userEvent.click(screen.getByRole("button", { name: "Yes, cancel booking" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Booking is already cancelled");
  });

  it("invites the user to browse events when there are no bookings", async () => {
    vi.mocked(bookingsApi.mine).mockResolvedValue([]);
    renderWithProviders(<MyBookingsPage />);

    expect(await screen.findByText("You have no bookings yet.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Browse events" })).toHaveAttribute("href", "/");
  });
});
