import { fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../api/client";
import { eventsApi } from "../api/endpoints";
import { makeEvent } from "../test/fixtures";
import { renderWithProviders } from "../test/utils";
import { AdminPage } from "./AdminPage";

vi.mock("../api/endpoints", async () => (await import("../test/mockApi")).createEndpointsMock());

const rock = makeEvent();

beforeEach(() => {
  for (const fn of Object.values(eventsApi)) vi.mocked(fn).mockReset();
  vi.mocked(eventsApi.list).mockResolvedValue([rock]);
});

async function openNewEventForm() {
  await userEvent.click(await screen.findByRole("button", { name: "New event" }));
  return screen.getByRole("dialog", { name: "New event" });
}

async function fillNewEvent(form: HTMLElement) {
  await userEvent.type(within(form).getByLabelText("Code"), "NEW-1");
  await userEvent.type(within(form).getByLabelText("Name"), "New Show");
  await userEvent.type(within(form).getByLabelText("Venue"), "Hall");
  await userEvent.selectOptions(within(form).getByLabelText("Category"), "theatre");
  fireEvent.change(within(form).getByLabelText("Starts at"), { target: { value: "2099-03-01T19:30" } });
  await userEvent.type(within(form).getByLabelText("Ticket price"), "250");
  await userEvent.type(within(form).getByLabelText("Seats"), "40");
}

describe("AdminPage", () => {
  it("summarises the listed events, seats and fully booked events", async () => {
    vi.mocked(eventsApi.list).mockResolvedValue([rock, makeEvent({ id: 2, code: "SOLD", name: "Hamlet", seatsAvailable: 0 })]);
    renderWithProviders(<AdminPage />);

    const stat = async (label: string) => (await screen.findByText(label)).parentElement as HTMLElement;
    expect(await stat("Events listed")).toHaveTextContent("2");
    expect(await stat("Seats available")).toHaveTextContent("10");
    expect(await stat("Fully booked")).toHaveTextContent("1");
  });

  it("lists events with their capacity", async () => {
    renderWithProviders(<AdminPage />);

    const row = (await screen.findByRole("row", { name: /Rock Night/ }));
    expect(within(row).getByText("ROCK")).toBeInTheDocument();
    expect(within(row).getByText("10")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Edit Rock Night" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete Rock Night" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add seats to Rock Night" })).toBeInTheDocument();
  });

  it("creates an event and refreshes the list", async () => {
    vi.mocked(eventsApi.create).mockResolvedValue(makeEvent({ id: 2, code: "NEW-1" }));
    renderWithProviders(<AdminPage />);
    const form = await openNewEventForm();

    await fillNewEvent(form);
    await userEvent.click(within(form).getByRole("button", { name: "Create event" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Event created");
    expect(eventsApi.create).toHaveBeenCalledWith({
      code: "NEW-1",
      name: "New Show",
      venue: "Hall",
      category: "theatre",
      startsAt: new Date("2099-03-01T19:30").toISOString(),
      ticketPrice: "250",
      seatsAvailable: 40,
    });
    expect(eventsApi.list).toHaveBeenCalledTimes(2);
  });

  it("shows field errors and does not call the API for an invalid event", async () => {
    renderWithProviders(<AdminPage />);
    const form = await openNewEventForm();

    await userEvent.click(within(form).getByRole("button", { name: "Create event" }));

    expect(within(form).getByText("Enter a name")).toBeInTheDocument();
    expect(within(form).getByText("Enter a venue")).toBeInTheDocument();
    expect(within(form).getByText("Choose a start time")).toBeInTheDocument();
    expect(eventsApi.create).not.toHaveBeenCalled();
  });

  it("shows the server's reason, such as a duplicate event code", async () => {
    vi.mocked(eventsApi.create).mockRejectedValue(new ApiError(409, "CONFLICT", "Event code 'NEW-1' already exists"));
    renderWithProviders(<AdminPage />);
    const form = await openNewEventForm();

    await fillNewEvent(form);
    await userEvent.click(within(form).getByRole("button", { name: "Create event" }));

    expect(await within(form).findByRole("alert")).toHaveTextContent("Event code 'NEW-1' already exists");
  });

  it("edits an event and sends only the changed fields", async () => {
    vi.mocked(eventsApi.update).mockResolvedValue({ ...rock, name: "Rock Night Reloaded" });
    renderWithProviders(<AdminPage />);

    await userEvent.click(await screen.findByRole("button", { name: "Edit Rock Night" }));
    const form = screen.getByRole("dialog", { name: "Edit event" });
    expect(within(form).getByLabelText("Venue")).toHaveValue("Delhi Arena");
    expect(within(form).queryByLabelText("Seats")).not.toBeInTheDocument();
    const name = within(form).getByLabelText("Name");
    await userEvent.clear(name);
    await userEvent.type(name, "Rock Night Reloaded");
    await userEvent.click(within(form).getByRole("button", { name: "Save changes" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Event updated");
    expect(eventsApi.update).toHaveBeenCalledWith(1, { name: "Rock Night Reloaded" });
  });

  it("deletes an event after confirmation", async () => {
    vi.mocked(eventsApi.remove).mockResolvedValue(undefined);
    renderWithProviders(<AdminPage />);

    await userEvent.click(await screen.findByRole("button", { name: "Delete Rock Night" }));
    const dialog = screen.getByRole("alertdialog", { name: "Delete Rock Night?" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Yes, delete event" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Event deleted");
    expect(eventsApi.remove).toHaveBeenCalledWith(1);
    expect(eventsApi.list).toHaveBeenCalledTimes(2);
  });

  it("explains why an event with bookings cannot be deleted", async () => {
    vi.mocked(eventsApi.remove).mockRejectedValue(
      new ApiError(409, "CONFLICT", "Event has bookings and cannot be deleted"),
    );
    renderWithProviders(<AdminPage />);

    await userEvent.click(await screen.findByRole("button", { name: "Delete Rock Night" }));
    await userEvent.click(screen.getByRole("button", { name: "Yes, delete event" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Event has bookings and cannot be deleted");
  });

  it("adds seats to an event", async () => {
    vi.mocked(eventsApi.addSeats).mockResolvedValue({ ...rock, seatsAvailable: 60 });
    renderWithProviders(<AdminPage />);

    await userEvent.click(await screen.findByRole("button", { name: "Add seats to Rock Night" }));
    const dialog = screen.getByRole("dialog", { name: "Add seats to Rock Night" });
    await userEvent.type(within(dialog).getByLabelText("Seats to add"), "50");
    await userEvent.click(within(dialog).getByRole("button", { name: "Add seats" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Added 50 seats to Rock Night");
    expect(eventsApi.addSeats).toHaveBeenCalledWith(1, 50);
  });

  it("rejects an invalid seat count without calling the API", async () => {
    renderWithProviders(<AdminPage />);

    await userEvent.click(await screen.findByRole("button", { name: "Add seats to Rock Night" }));
    const dialog = screen.getByRole("dialog", { name: "Add seats to Rock Night" });
    await userEvent.type(within(dialog).getByLabelText("Seats to add"), "0");
    await userEvent.click(within(dialog).getByRole("button", { name: "Add seats" }));

    expect(within(dialog).getByRole("alert")).toHaveTextContent("Enter a whole number from 1 to 1,000,000");
    expect(eventsApi.addSeats).not.toHaveBeenCalled();
  });
});
