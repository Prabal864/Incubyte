import type { EventInput } from "../api/types";

const WHOLE_NUMBER = /^-?\d+$/;
const EVENT_CODE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,31}$/;
const PRICE = /^\d{1,8}(\.\d{1,2})?$/;
const MAX_SEATS = 1_000_000;

/** Returns an error message, or null when the ticket count is acceptable. */
export function validateTicketCount(value: string | number, seatsAvailable: number): string | null {
  const text = String(value).trim();
  if (text === "") return "Enter the number of tickets";
  if (!WHOLE_NUMBER.test(text)) return "Tickets must be a whole number";
  const count = Number(text);
  if (count < 1) return "Choose at least 1 ticket";
  if (count > seatsAvailable) {
    return `Only ${seatsAvailable} ${seatsAvailable === 1 ? "seat" : "seats"} available`;
  }
  return null;
}

export type EventFormErrors = Partial<Record<keyof EventInput, string>>;

interface EventValidationOptions {
  /** New events must start in the future; an event being edited may already have started. */
  requireFutureStart?: boolean;
}

export function validateEventInput(
  input: EventInput,
  now: Date,
  { requireFutureStart = true }: EventValidationOptions = {},
): EventFormErrors {
  const errors: EventFormErrors = {};

  if (!EVENT_CODE.test(input.code.trim())) {
    errors.code = "Use 1-32 letters, digits, '-' or '_'";
  }
  if (!input.name.trim()) errors.name = "Enter a name";
  if (!input.venue.trim()) errors.venue = "Enter a venue";

  if (!input.startsAt) {
    errors.startsAt = "Choose a start time";
  } else if (requireFutureStart && new Date(input.startsAt).getTime() <= now.getTime()) {
    errors.startsAt = "Start time must be in the future";
  }

  const price = input.ticketPrice.trim();
  if (!price) {
    errors.ticketPrice = "Enter a price";
  } else if (/^-/.test(price) || Number.isNaN(Number(price))) {
    errors.ticketPrice = "Price must be zero or more";
  } else if (!PRICE.test(price)) {
    errors.ticketPrice = "Price can have at most 2 decimals";
  }

  if (!Number.isInteger(input.seatsAvailable) || input.seatsAvailable < 0 || input.seatsAvailable > MAX_SEATS) {
    errors.seatsAvailable = `Seats must be a whole number from 0 to ${MAX_SEATS.toLocaleString("en-US")}`;
  }

  return errors;
}

/** Returns an error message, or null when `value` is a valid number of seats to add. */
export function validateSeatsToAdd(value: string): string | null {
  const text = value.trim();
  const count = Number(text);
  if (!WHOLE_NUMBER.test(text) || count < 1 || count > MAX_SEATS) {
    return `Enter a whole number from 1 to ${MAX_SEATS.toLocaleString("en-US")}`;
  }
  return null;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;

export interface RegisterErrors {
  name?: string;
  email?: string;
  password?: string;
}

export function validateRegistration(input: { name: string; email: string; password: string }): RegisterErrors {
  const errors: RegisterErrors = {};
  if (!input.name.trim()) errors.name = "Enter your name";
  if (!EMAIL.test(input.email.trim())) errors.email = "Enter a valid email address";
  if (input.password.length < MIN_PASSWORD_LENGTH) {
    errors.password = `Password must be at least ${MIN_PASSWORD_LENGTH} characters`;
  }
  return errors;
}

export interface SearchFilterErrors {
  price?: string;
  dates?: string;
}

export function validateSearchFilters(filters: {
  minPrice: string;
  maxPrice: string;
  dateFrom: string;
  dateTo: string;
}): SearchFilterErrors {
  const errors: SearchFilterErrors = {};
  const min = filters.minPrice.trim();
  const max = filters.maxPrice.trim();
  if (min && max && Number(min) > Number(max)) errors.price = "Min price cannot exceed max price";
  if (filters.dateFrom && filters.dateTo && filters.dateFrom > filters.dateTo) {
    errors.dates = "From date cannot be after to date";
  }
  return errors;
}
