"""Small HTTP helpers that keep test bodies focused on behaviour rather than setup."""

from fastapi.testclient import TestClient

DEFAULT_PASSWORD = "Str0ng!Pass"


def register(
    client: TestClient,
    email: str = "user@example.com",
    password: str = DEFAULT_PASSWORD,
    name: str = "Test User",
):
    return client.post(
        "/api/auth/register", json={"email": email, "password": password, "name": name}
    )


def login(client: TestClient, email: str, password: str = DEFAULT_PASSWORD):
    return client.post("/api/auth/login", json={"email": email, "password": password})


def auth_header(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def user_headers(client: TestClient, email: str = "user@example.com") -> dict[str, str]:
    response = register(client, email=email)
    assert response.status_code == 201, response.text
    return auth_header(response.json()["access_token"])


def admin_headers(client: TestClient) -> dict[str, str]:
    response = login(client, "admin@example.com", "Admin@12345")
    assert response.status_code == 200, response.text
    return auth_header(response.json()["access_token"])
