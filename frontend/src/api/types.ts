/** Wire types mirroring the Spring Boot API's JSON responses. */

export type Role = "user" | "admin";

export type EventCategory = "concert" | "conference" | "sports" | "theatre" | "comedy" | "other";

export const EVENT_CATEGORIES: readonly EventCategory[] = [
  "concert",
  "conference",
  "sports",
  "theatre",
  "comedy",
  "other",
];

export interface User {
  id: number;
  email: string;
  name: string;
  role: Role;
  createdAt: string;
}

export interface AuthResponse {
  accessToken: string;
  tokenType: string;
  user: User;
}

export interface EventItem {
  id: number;
  code: string;
  name: string;
  venue: string;
  category: EventCategory;
  /** ISO-8601 instant in UTC. */
  startsAt: string;
  ticketPrice: number;
  seatsAvailable: number;
}

export type BookingStatus = "confirmed" | "cancelled";

export interface Booking {
  id: number;
  event: Pick<EventItem, "id" | "code" | "name" | "venue" | "category" | "startsAt">;
  tickets: number;
  unitPrice: number;
  totalPrice: number;
  bookedAt: string;
  status: BookingStatus;
  cancelledAt: string | null;
  cancellable: boolean;
}

export interface EventSearchParams {
  name?: string;
  venue?: string;
  category?: EventCategory | "";
  dateFrom?: string;
  dateTo?: string;
  minPrice?: string;
  maxPrice?: string;
}

export interface EventInput {
  code: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: string;
  ticketPrice: string;
  seatsAvailable: number;
}

export interface FieldIssue {
  field: string;
  message: string;
}
