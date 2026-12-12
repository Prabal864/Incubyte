import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../api/client";
import { authApi } from "../api/endpoints";
import { makeUser } from "../test/fixtures";
import { renderWithProviders } from "../test/utils";
import { LoginPage } from "./LoginPage";

vi.mock("../api/endpoints", async () => (await import("../test/mockApi")).createEndpointsMock());

function renderLogin(route: Parameters<typeof renderWithProviders>[1] = "/login") {
  return renderWithProviders(
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<div>REGISTER PAGE</div>} />
      <Route path="/bookings" element={<div>BOOKINGS PAGE</div>} />
      <Route path="/" element={<div>HOME PAGE</div>} />
    </Routes>,
    route,
  );
}

async function fillAndSubmit(email: string, password: string) {
  if (email) await userEvent.type(screen.getByLabelText("Email"), email);
  if (password) await userEvent.type(screen.getByLabelText("Password"), password);
  await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
}

beforeEach(() => {
  vi.mocked(authApi.login).mockReset();
});

describe("LoginPage", () => {
  it("signs in and goes home", async () => {
    vi.mocked(authApi.login).mockResolvedValue({ accessToken: "t", tokenType: "bearer", user: makeUser() });
    renderLogin();

    await fillAndSubmit("ann@example.com", "Str0ng!Pass");

    expect(await screen.findByText("HOME PAGE")).toBeInTheDocument();
    expect(authApi.login).toHaveBeenCalledWith("ann@example.com", "Str0ng!Pass");
  });

  it("returns to the page the user was trying to open", async () => {
    vi.mocked(authApi.login).mockResolvedValue({ accessToken: "t", tokenType: "bearer", user: makeUser() });
    renderLogin({ pathname: "/login", state: { from: "/bookings" } });

    await fillAndSubmit("ann@example.com", "Str0ng!Pass");

    expect(await screen.findByText("BOOKINGS PAGE")).toBeInTheDocument();
  });

  it("shows the server's message for wrong credentials", async () => {
    vi.mocked(authApi.login).mockRejectedValue(new ApiError(401, "UNAUTHORIZED", "Invalid email or password"));
    renderLogin();

    await fillAndSubmit("ann@example.com", "wrong");

    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid email or password");
  });

  it("asks for both fields before calling the API", async () => {
    renderLogin();

    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));

    expect(screen.getByText("Enter your email")).toBeInTheDocument();
    expect(screen.getByText("Enter your password")).toBeInTheDocument();
    expect(authApi.login).not.toHaveBeenCalled();
  });

  it("links to registration", async () => {
    renderLogin();

    await userEvent.click(screen.getByRole("link", { name: "Create an account" }));

    expect(screen.getByText("REGISTER PAGE")).toBeInTheDocument();
  });
});
