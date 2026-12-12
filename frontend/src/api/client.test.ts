import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, request, setUnauthorizedHandler, tokenStore } from "./client";

const fetchMock = vi.fn();

function respond(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  setUnauthorizedHandler(null);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("request", () => {
  it("sends JSON bodies with a content type", async () => {
    fetchMock.mockResolvedValue(respond(200, { ok: true }));

    await request("/api/things", { method: "POST", body: { a: 1 } });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/things");
    expect(init.method).toBe("POST");
    expect(init.body).toBe(JSON.stringify({ a: 1 }));
    expect((init.headers as Headers).get("Content-Type")).toBe("application/json");
  });

  it("attaches the stored bearer token", async () => {
    tokenStore.set("abc.def.ghi");
    fetchMock.mockResolvedValue(respond(200, {}));

    await request("/api/events");

    const init = fetchMock.mock.calls[0]![1] as RequestInit;
    expect((init.headers as Headers).get("Authorization")).toBe("Bearer abc.def.ghi");
  });

  it("omits the Authorization header when there is no token", async () => {
    fetchMock.mockResolvedValue(respond(200, {}));

    await request("/api/events");

    const init = fetchMock.mock.calls[0]![1] as RequestInit;
    expect((init.headers as Headers).has("Authorization")).toBe(false);
  });

  it("builds a query string and skips empty values", async () => {
    fetchMock.mockResolvedValue(respond(200, []));

    await request("/api/events/search", { query: { name: "rock", venue: "", category: undefined, minPrice: "100" } });

    expect(fetchMock.mock.calls[0]![0]).toBe("/api/events/search?name=rock&minPrice=100");
  });

  it("returns undefined for 204 responses", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));

    await expect(request("/api/events/1", { method: "DELETE" })).resolves.toBeUndefined();
  });

  it("turns the error envelope into an ApiError", async () => {
    fetchMock.mockResolvedValue(
      respond(400, {
        error: {
          code: "VALIDATION_ERROR",
          message: "tickets: must be greater than or equal to 1",
          details: [{ field: "tickets", message: "must be greater than or equal to 1" }],
        },
      }),
    );

    const error = await request("/api/events/1/book", { method: "POST", body: { tickets: 0 } }).catch((e) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 400,
      code: "VALIDATION_ERROR",
      message: "tickets: must be greater than or equal to 1",
      details: [{ field: "tickets", message: "must be greater than or equal to 1" }],
    });
  });

  it("falls back to a generic message when the error body is not JSON", async () => {
    fetchMock.mockResolvedValue(new Response("<html>Bad gateway</html>", { status: 502 }));

    const error = await request("/api/events").catch((e) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(502);
    expect(error.message).toBe("Something went wrong. Please try again.");
  });

  it("reports an unreachable server as a status 0 ApiError", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));

    const error = await request("/api/events").catch((e) => e);

    expect(error).toMatchObject({ status: 0, code: "NETWORK_ERROR" });
    expect(error.message).toMatch(/reach the server/i);
  });

  it("clears the token and notifies the app on 401 when a token was sent", async () => {
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);
    tokenStore.set("expired");
    fetchMock.mockResolvedValue(respond(401, { error: { code: "UNAUTHORIZED", message: "Token has expired" } }));

    await expect(request("/api/events")).rejects.toMatchObject({ status: 401 });

    expect(tokenStore.get()).toBeNull();
    expect(onUnauthorized).toHaveBeenCalledOnce();
  });

  it("does not treat a failed login (no token sent) as an expired session", async () => {
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);
    fetchMock.mockResolvedValue(respond(401, { error: { code: "UNAUTHORIZED", message: "Invalid email or password" } }));

    await expect(request("/api/auth/login", { method: "POST", body: {} })).rejects.toMatchObject({
      message: "Invalid email or password",
    });

    expect(onUnauthorized).not.toHaveBeenCalled();
  });
});
