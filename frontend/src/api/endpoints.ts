import { request } from "./client";
import type { AuthResponse, Booking, EventInput, EventItem, EventSearchParams, User } from "./types";

export const authApi = {
  register: (input: { name: string; email: string; password: string }) =>
    request<AuthResponse>("/api/auth/register", { method: "POST", body: input }),
  login: (email: string, password: string) =>
    request<AuthResponse>("/api/auth/login", { method: "POST", body: { email, password } }),
  me: () => request<User>("/api/auth/me"),
};

export type EventUpdate = Partial<Omit<EventInput, "seatsAvailable">>;

export const eventsApi = {
  list: () => request<EventItem[]>("/api/events"),
  search: (params: EventSearchParams) => request<EventItem[]>("/api/events/search", { query: params }),
  create: (input: EventInput) => request<EventItem>("/api/events", { method: "POST", body: input }),
  update: (id: number, changes: EventUpdate) =>
    request<EventItem>(`/api/events/${id}`, { method: "PUT", body: changes }),
  remove: (id: number) => request(`/api/events/${id}`, { method: "DELETE" }),
  addSeats: (id: number, seats: number) =>
    request<EventItem>(`/api/events/${id}/add-seats`, { method: "POST", body: { seats } }),
};

export const bookingsApi = {
  book: (eventId: number, tickets: number) =>
    request<Booking>(`/api/events/${eventId}/book`, { method: "POST", body: { tickets } }),
  mine: () => request<Booking[]>("/api/bookings/me"),
  cancel: (bookingId: number) => request<Booking>(`/api/bookings/${bookingId}/cancel`, { method: "POST" }),
};
