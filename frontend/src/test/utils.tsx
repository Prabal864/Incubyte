import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import { MemoryRouter } from "react-router-dom";
import { vi } from "vitest";
import { tokenStore } from "../api/client";
import { authApi } from "../api/endpoints";
import type { User } from "../api/types";
import { AuthProvider } from "../auth/AuthContext";

type Route = string | { pathname: string; state?: unknown };

export function renderWithProviders(ui: ReactElement, route: Route = "/") {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <AuthProvider>{ui}</AuthProvider>
    </MemoryRouter>,
  );
}

/** Pretends a valid token for `user` is already stored, as after a page reload. */
export function signInAs(user: User) {
  tokenStore.set("test-token");
  vi.mocked(authApi.me).mockResolvedValue(user);
}
