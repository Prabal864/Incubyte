import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { tokenStore } from "./api/client";
import { authApi, eventsApi } from "./api/endpoints";
import { App } from "./App";
import { makeUser } from "./test/fixtures";
import { renderWithProviders, signInAs } from "./test/utils";

vi.mock("./api/endpoints", async () => (await import("./test/mockApi")).createEndpointsMock());

beforeEach(() => {
  vi.mocked(authApi.me).mockReset();
  vi.mocked(eventsApi.list).mockReset();
  vi.mocked(eventsApi.list).mockResolvedValue([]);
});

describe("App routing", () => {
  it("sends anonymous visitors to the sign-in page", async () => {
    renderWithProviders(<App />, "/");

    expect(await screen.findByRole("heading", { name: "Sign in" })).toBeInTheDocument();
  });

  it("shows a loading state while a stored session is verified", () => {
    tokenStore.set("stored");
    vi.mocked(authApi.me).mockReturnValue(new Promise(() => {}));

    renderWithProviders(<App />, "/");

    expect(screen.getByRole("status")).toHaveTextContent("Loading");
  });

  it("shows the events page and navigation to a signed-in user", async () => {
    signInAs(makeUser());
    renderWithProviders(<App />, "/");

    expect(await screen.findByRole("heading", { name: "Upcoming events" })).toBeInTheDocument();
    expect(screen.getByText("Ann")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "My bookings" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Admin" })).not.toBeInTheDocument();
  });

  it("keeps regular users out of the admin area", async () => {
    signInAs(makeUser());
    renderWithProviders(<App />, "/admin");

    expect(await screen.findByRole("heading", { name: "Admins only" })).toBeInTheDocument();
  });

  it("gives admins the management page and navigation link", async () => {
    signInAs(makeUser({ role: "admin", name: "Root" }));
    renderWithProviders(<App />, "/admin");

    expect(await screen.findByRole("heading", { name: "Manage events" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Admin" })).toBeInTheDocument();
  });

  it("signs the user out", async () => {
    signInAs(makeUser());
    renderWithProviders(<App />, "/");
    await screen.findByRole("heading", { name: "Upcoming events" });

    await userEvent.click(screen.getByRole("button", { name: "Sign out" }));

    expect(await screen.findByRole("heading", { name: "Sign in" })).toBeInTheDocument();
    expect(tokenStore.get()).toBeNull();
  });

  it("shows a friendly page for unknown routes", async () => {
    signInAs(makeUser());
    renderWithProviders(<App />, "/nope");

    expect(await screen.findByRole("heading", { name: "Page not found" })).toBeInTheDocument();
  });
});
