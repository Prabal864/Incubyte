import { beforeEach, describe, expect, it, vi } from "vitest";
import * as client from "./client";
import { authApi, bookingsApi, eventsApi } from "./endpoints";

const request = vi.spyOn(client, "request");

beforeEach(() => {
  request.mockReset();
  request.mockResolvedValue(undefined);
});

describe("authApi", () => {
  it("registers and logs in against the auth endpoints", async () => {
    await authApi.register({ name: "Ann", email: "ann@example.com", password: "Str0ng!Pass" });
    await authApi.login("ann@example.com", "Str0ng!Pass");

    expect(request).toHaveBeenNthCalledWith(1, "/api/auth/register", {
      method: "POST",
      body: { name: "Ann", email: "ann@example.com", password: "Str0ng!Pass" },
    });
    expect(request).toHaveBeenNthCalledWith(2, "/api/auth/login", {
      method: "POST",
      body: { email: "ann@example.com", password: "Str0ng!Pass" },
    });
  });
});

describe("eventsApi", () => {
  it("lists upcoming events", async () => {
    await eventsApi.list();

    expect(request).toHaveBeenCalledWith("/api/events");
  });

  it("searches with the given filters", async () => {
    await eventsApi.search({ name: "rock", category: "concert", minPrice: "100" });

    expect(request).toHaveBeenCalledWith("/api/events/search", {
      query: { name: "rock", category: "concert", minPrice: "100" },
    });
  });

  it("creates, updates and deletes events", async () => {
    const input = {
      code: "ROCK",
      name: "Rock",
      venue: "Arena",
      category: "concert" as const,
      startsAt: "2030-03-01T14:00:00.000Z",
      ticketPrice: "1500",
      seatsAvailable: 10,
    };

    await eventsApi.create(input);
    await eventsApi.update(7, { name: "Renamed" });
    await eventsApi.remove(7);

    expect(request).toHaveBeenNthCalledWith(1, "/api/events", { method: "POST", body: input });
    expect(request).toHaveBeenNthCalledWith(2, "/api/events/7", { method: "PUT", body: { name: "Renamed" } });
    expect(request).toHaveBeenNthCalledWith(3, "/api/events/7", { method: "DELETE" });
  });

  it("adds seats", async () => {
    await eventsApi.addSeats(7, 50);

    expect(request).toHaveBeenCalledWith("/api/events/7/add-seats", { method: "POST", body: { seats: 50 } });
  });
});

describe("bookingsApi", () => {
  it("books tickets, lists my bookings and cancels", async () => {
    await bookingsApi.book(3, 2);
    await bookingsApi.mine();
    await bookingsApi.cancel(9);

    expect(request).toHaveBeenNthCalledWith(1, "/api/events/3/book", { method: "POST", body: { tickets: 2 } });
    expect(request).toHaveBeenNthCalledWith(2, "/api/bookings/me");
    expect(request).toHaveBeenNthCalledWith(3, "/api/bookings/9/cancel", { method: "POST" });
  });
});
