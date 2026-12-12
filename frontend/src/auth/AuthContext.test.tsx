import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, tokenStore } from "../api/client";
import { authApi } from "../api/endpoints";
import type { AuthResponse, User } from "../api/types";
import { AuthProvider, useAuth } from "./AuthContext";

vi.mock("../api/endpoints", () => ({
  authApi: { login: vi.fn(), register: vi.fn(), me: vi.fn() },
}));

const user: User = { id: 1, email: "ann@example.com", name: "Ann", role: "user", createdAt: "2030-01-01T00:00:00Z" };
const session: AuthResponse = { accessToken: "token-1", tokenType: "bearer", user };

function Probe() {
  const auth = useAuth();
  return (
    <div>
      <span data-testid="state">{auth.isLoading ? "loading" : (auth.user?.name ?? "anonymous")}</span>
      <span data-testid="admin">{String(auth.isAdmin)}</span>
      <button onClick={() => auth.login("ann@example.com", "pw").catch(() => {})}>login</button>
      <button onClick={() => auth.register({ name: "Ann", email: "ann@example.com", password: "pw" })}>register</button>
      <button onClick={auth.logout}>logout</button>
    </div>
  );
}

function renderProbe() {
  return render(
    <AuthProvider>
      <Probe />
    </AuthProvider>,
  );
}

beforeEach(() => {
  vi.mocked(authApi.login).mockReset();
  vi.mocked(authApi.register).mockReset();
  vi.mocked(authApi.me).mockReset();
});

describe("AuthProvider", () => {
  it("starts anonymous when there is no stored token", () => {
    renderProbe();

    expect(screen.getByTestId("state")).toHaveTextContent("anonymous");
    expect(authApi.me).not.toHaveBeenCalled();
  });

  it("restores the session from a stored token", async () => {
    tokenStore.set("stored");
    vi.mocked(authApi.me).mockResolvedValue(user);

    renderProbe();

    expect(screen.getByTestId("state")).toHaveTextContent("loading");
    await waitFor(() => expect(screen.getByTestId("state")).toHaveTextContent("Ann"));
  });

  it("drops an invalid stored token", async () => {
    tokenStore.set("stale");
    vi.mocked(authApi.me).mockRejectedValue(new ApiError(401, "UNAUTHORIZED", "Token has expired"));

    renderProbe();

    await waitFor(() => expect(screen.getByTestId("state")).toHaveTextContent("anonymous"));
    expect(tokenStore.get()).toBeNull();
  });

  it("logs in, stores the token and exposes the user", async () => {
    vi.mocked(authApi.login).mockResolvedValue(session);
    renderProbe();

    await userEvent.click(screen.getByText("login"));

    await waitFor(() => expect(screen.getByTestId("state")).toHaveTextContent("Ann"));
    expect(tokenStore.get()).toBe("token-1");
  });

  it("registers and signs the new user in", async () => {
    vi.mocked(authApi.register).mockResolvedValue(session);
    renderProbe();

    await userEvent.click(screen.getByText("register"));

    await waitFor(() => expect(screen.getByTestId("state")).toHaveTextContent("Ann"));
  });

  it("stays anonymous when login fails", async () => {
    vi.mocked(authApi.login).mockRejectedValue(new ApiError(401, "UNAUTHORIZED", "Invalid email or password"));
    renderProbe();

    await userEvent.click(screen.getByText("login"));

    expect(screen.getByTestId("state")).toHaveTextContent("anonymous");
    expect(tokenStore.get()).toBeNull();
  });

  it("reports admins", async () => {
    tokenStore.set("stored");
    vi.mocked(authApi.me).mockResolvedValue({ ...user, role: "admin" });

    renderProbe();

    await waitFor(() => expect(screen.getByTestId("admin")).toHaveTextContent("true"));
  });

  it("logs out and clears the token", async () => {
    vi.mocked(authApi.login).mockResolvedValue(session);
    renderProbe();
    await userEvent.click(screen.getByText("login"));
    await waitFor(() => expect(screen.getByTestId("state")).toHaveTextContent("Ann"));

    await userEvent.click(screen.getByText("logout"));

    expect(screen.getByTestId("state")).toHaveTextContent("anonymous");
    expect(tokenStore.get()).toBeNull();
  });
});
