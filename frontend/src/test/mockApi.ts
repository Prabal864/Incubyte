import { vi } from "vitest";

/** Factory for `vi.mock("../api/endpoints", ...)` so page tests never touch the network. */
export function createEndpointsMock() {
  return {
    authApi: { login: vi.fn(), register: vi.fn(), me: vi.fn() },
    eventsApi: {
      list: vi.fn(),
      search: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      remove: vi.fn(),
      addSeats: vi.fn(),
    },
    bookingsApi: { book: vi.fn(), mine: vi.fn(), cancel: vi.fn() },
  };
}
