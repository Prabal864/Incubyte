import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../api/client";
import { bookingsApi, eventsApi } from "../api/endpoints";
import { makeBooking, makeEvent } from "../test/fixtures";
import { renderWithProviders } from "../test/utils";
import { EventsPage } from "./EventsPage";

vi.mock("../api/endpoints", async () => (await import("../test/mockApi")).createEndpointsMock());

const rock = makeEvent();
const jazz = makeEvent({ id: 2, code: "JAZZ", name: "Jazz Evening", ticketPrice: 800, seatsAvailable: 0 });

beforeEach(() => {
  for (const fn of [eventsApi.list, eventsApi.search, bookingsApi.book]) vi.mocked(fn).mockReset();
  vi.mocked(eventsApi.list).mockResolvedValue([rock, jazz]);
  vi.mocked(eventsApi.search).mockResolvedValue([rock]);
});

describe("EventsPage", () => {
  it("lists upcoming events and disables sold-out ones", async () => {
    renderWithProviders(<EventsPage />);

    expect(await screen.findByRole("heading", { name: "Rock Night" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Jazz Evening" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Book tickets" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Sold out" })).toBeDisabled();
  });

  it("shows an empty state when nothing matches", async () => {
    vi.mocked(eventsApi.list).mockResolvedValue([]);
    renderWithProviders(<EventsPage />);

    expect(await screen.findByText("No events match your search.")).toBeInTheDocument();
  });

  it("explains a loading failure and lets the user retry", async () => {
    vi.mocked(eventsApi.list)
      .mockRejectedValueOnce(new ApiError(0, "NETWORK_ERROR", "Cannot reach the server. Check your connection and try again."))
      .mockResolvedValueOnce([rock]);
    renderWithProviders(<EventsPage />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Cannot reach the server");
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByRole("heading", { name: "Rock Night" })).toBeInTheDocument();
  });

  it("searches with the entered filters", async () => {
    renderWithProviders(<EventsPage />);
    await screen.findByRole("heading", { name: "Rock Night" });

    await userEvent.type(screen.getByLabelText("Name"), "rock");
    await userEvent.type(screen.getByLabelText("Venue"), "delhi");
    await userEvent.selectOptions(screen.getByLabelText("Category"), "concert");
    await userEvent.type(screen.getByLabelText("Min price"), "100");
    await userEvent.type(screen.getByLabelText("Max price"), "2000");
    await userEvent.click(screen.getByRole("button", { name: "Search" }));

    await waitFor(() =>
      expect(eventsApi.search).toHaveBeenCalledWith(
        expect.objectContaining({ name: "rock", venue: "delhi", category: "concert", minPrice: "100", maxPrice: "2000" }),
      ),
    );
    expect(screen.queryByRole("heading", { name: "Jazz Evening" })).not.toBeInTheDocument();
  });

  it("blocks contradictory ranges without calling the API", async () => {
    renderWithProviders(<EventsPage />);
    await screen.findByRole("heading", { name: "Rock Night" });

    await userEvent.type(screen.getByLabelText("Min price"), "500");
    await userEvent.type(screen.getByLabelText("Max price"), "100");
    await userEvent.click(screen.getByRole("button", { name: "Search" }));

    expect(screen.getByText("Min price cannot exceed max price")).toBeInTheDocument();
    expect(eventsApi.search).not.toHaveBeenCalled();
  });

  it("resets the filters and shows every upcoming event again", async () => {
    renderWithProviders(<EventsPage />);
    await screen.findByRole("heading", { name: "Rock Night" });
    await userEvent.type(screen.getByLabelText("Name"), "rock");
    await userEvent.click(screen.getByRole("button", { name: "Search" }));
    await waitFor(() => expect(eventsApi.search).toHaveBeenCalled());

    await userEvent.click(screen.getByRole("button", { name: "Reset" }));

    expect(await screen.findByRole("heading", { name: "Jazz Evening" })).toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toHaveValue("");
  });

  it("books tickets through the dialog and refreshes the list", async () => {
    vi.mocked(bookingsApi.book).mockResolvedValue(makeBooking({ tickets: 2 }));
    renderWithProviders(<EventsPage />);

    await userEvent.click(await screen.findByRole("button", { name: "Book tickets" }));
    const dialog = screen.getByRole("dialog", { name: "Book tickets for Rock Night" });
    const input = within(dialog).getByLabelText("Number of tickets");
    await userEvent.clear(input);
    await userEvent.type(input, "2");
    await userEvent.click(within(dialog).getByRole("button", { name: "Confirm booking" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Booked 2 tickets for Rock Night");
    expect(bookingsApi.book).toHaveBeenCalledWith(rock.id, 2);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(eventsApi.list).toHaveBeenCalledTimes(2);
  });
});
