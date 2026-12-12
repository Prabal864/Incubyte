import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../api/client";
import { authApi } from "../api/endpoints";
import { makeUser } from "../test/fixtures";
import { renderWithProviders } from "../test/utils";
import { RegisterPage } from "./RegisterPage";

vi.mock("../api/endpoints", async () => (await import("../test/mockApi")).createEndpointsMock());

function renderRegister() {
  return renderWithProviders(
    <Routes>
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/" element={<div>HOME PAGE</div>} />
    </Routes>,
    "/register",
  );
}

async function fill(name: string, email: string, password: string) {
  // user-event rejects empty strings, so only type into the fields that have a value.
  if (name) await userEvent.type(screen.getByLabelText("Name"), name);
  if (email) await userEvent.type(screen.getByLabelText("Email"), email);
  if (password) await userEvent.type(screen.getByLabelText("Password"), password);
  await userEvent.click(screen.getByRole("button", { name: "Create account" }));
}

beforeEach(() => {
  vi.mocked(authApi.register).mockReset();
});

describe("RegisterPage", () => {
  it("creates the account and signs the user in", async () => {
    vi.mocked(authApi.register).mockResolvedValue({ accessToken: "t", tokenType: "bearer", user: makeUser() });
    renderRegister();

    await fill("Ann", "ann@example.com", "Str0ng!Pass");

    expect(await screen.findByText("HOME PAGE")).toBeInTheDocument();
    expect(authApi.register).toHaveBeenCalledWith({ name: "Ann", email: "ann@example.com", password: "Str0ng!Pass" });
  });

  it("validates the form before calling the API", async () => {
    renderRegister();

    await fill("", "not-an-email", "short");

    expect(screen.getByText("Enter your name")).toBeInTheDocument();
    expect(screen.getByText("Enter a valid email address")).toBeInTheDocument();
    expect(screen.getByText("Password must be at least 8 characters")).toBeInTheDocument();
    expect(authApi.register).not.toHaveBeenCalled();
  });

  it("shows the server's message when the email is taken", async () => {
    vi.mocked(authApi.register).mockRejectedValue(new ApiError(409, "CONFLICT", "Email is already registered"));
    renderRegister();

    await fill("Ann", "ann@example.com", "Str0ng!Pass");

    expect(await screen.findByRole("alert")).toHaveTextContent("Email is already registered");
  });
});
