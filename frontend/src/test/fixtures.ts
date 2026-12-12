import type { Booking, EventItem, User } from "../api/types";

export const makeUser = (overrides: Partial<User> = {}): User => ({
  id: 1,
  email: "ann@example.com",
  name: "Ann",
  role: "user",
  createdAt: "2030-01-01T00:00:00Z",
  ...overrides,
});

/** Events default to 2099 so they are always "upcoming" regardless of when the tests run. */
export const makeEvent = (overrides: Partial<EventItem> = {}): EventItem => ({
  id: 1,
  code: "ROCK",
  name: "Rock Night",
  venue: "Delhi Arena",
  category: "concert",
  startsAt: "2099-06-01T18:00:00Z",
  ticketPrice: 1500,
  seatsAvailable: 10,
  ...overrides,
});

export const makeBooking = (overrides: Partial<Booking> = {}): Booking => ({
  id: 1,
  event: {
    id: 1,
    code: "ROCK",
    name: "Rock Night",
    venue: "Delhi Arena",
    category: "concert",
    startsAt: "2099-06-01T18:00:00Z",
  },
  tickets: 2,
  unitPrice: 1500,
  totalPrice: 3000,
  bookedAt: "2030-01-15T12:00:00Z",
  status: "confirmed",
  cancelledAt: null,
  cancellable: true,
  ...overrides,
});
