from datetime import timedelta

import pytest

from tests.helpers import DEFAULT_PASSWORD, auth_header, login, register


class TestRegister:
    def test_creates_user_and_returns_token_without_password(self, client):
        response = register(client, email="alice@example.com", name="Alice")

        assert response.status_code == 201
        body = response.json()
        assert body["token_type"] == "bearer"
        assert body["access_token"]
        assert body["user"]["email"] == "alice@example.com"
        assert body["user"]["name"] == "Alice"
        assert body["user"]["role"] == "user"
        assert "password" not in str(body).lower()

    def test_normalises_email_to_lowercase(self, client):
        response = register(client, email="  Bob@Example.COM ")

        assert response.status_code == 201
        assert response.json()["user"]["email"] == "bob@example.com"

    def test_rejects_duplicate_email_case_insensitively(self, client):
        register(client, email="carol@example.com")

        response = register(client, email="CAROL@example.com")

        assert response.status_code == 409
        assert response.json()["error"]["message"] == "Email is already registered"

    def test_cannot_self_assign_admin_role(self, client):
        response = client.post(
            "/api/auth/register",
            json={
                "email": "sneaky@example.com",
                "password": DEFAULT_PASSWORD,
                "name": "Sneaky",
                "role": "admin",
            },
        )

        assert response.status_code == 201
        assert response.json()["user"]["role"] == "user"

    @pytest.mark.parametrize(
        ("payload", "field"),
        [
            ({"email": "not-an-email", "password": DEFAULT_PASSWORD, "name": "X"}, "email"),
            ({"email": "a@example.com", "password": "short", "name": "X"}, "password"),
            ({"email": "a@example.com", "password": "x" * 73, "name": "X"}, "password"),
            ({"email": "a@example.com", "password": DEFAULT_PASSWORD, "name": "  "}, "name"),
            ({"email": "a@example.com", "password": DEFAULT_PASSWORD}, "name"),
        ],
    )
    def test_rejects_invalid_payloads_with_field_details(self, client, payload, field):
        response = client.post("/api/auth/register", json=payload)

        assert response.status_code == 422
        error = response.json()["error"]
        assert error["code"] == "VALIDATION_ERROR"
        assert any(detail["field"] == field for detail in error["details"])


class TestLogin:
    def test_returns_token_for_valid_credentials(self, client):
        register(client, email="dave@example.com")

        response = login(client, "DAVE@example.com")

        assert response.status_code == 200
        body = response.json()
        assert body["access_token"]
        assert body["user"]["email"] == "dave@example.com"

    def test_rejects_wrong_password(self, client):
        register(client, email="erin@example.com")

        response = login(client, "erin@example.com", "Wr0ng!Pass")

        assert response.status_code == 401
        assert response.json()["error"]["message"] == "Invalid email or password"

    def test_unknown_email_gets_same_error_as_wrong_password(self, client):
        response = login(client, "ghost@example.com")

        assert response.status_code == 401
        assert response.json()["error"]["message"] == "Invalid email or password"

    def test_seeded_admin_can_log_in_with_admin_role(self, client):
        response = login(client, "admin@example.com", "Admin@12345")

        assert response.status_code == 200
        assert response.json()["user"]["role"] == "admin"


class TestCurrentUser:
    def test_returns_profile_for_valid_token(self, client):
        token = register(client, email="frank@example.com").json()["access_token"]

        response = client.get("/api/auth/me", headers=auth_header(token))

        assert response.status_code == 200
        assert response.json()["email"] == "frank@example.com"

    def test_requires_token(self, client):
        response = client.get("/api/auth/me")

        assert response.status_code == 401
        assert response.headers["www-authenticate"] == "Bearer"

    def test_rejects_tampered_token(self, client):
        token = register(client).json()["access_token"]

        response = client.get("/api/auth/me", headers=auth_header(token[:-2] + "xx"))

        assert response.status_code == 401

    def test_rejects_expired_token(self, client, clock, settings):
        token = register(client).json()["access_token"]

        clock.advance(timedelta(minutes=settings.jwt_expires_minutes + 1))
        response = client.get("/api/auth/me", headers=auth_header(token))

        assert response.status_code == 401
        assert response.json()["error"]["message"] == "Token has expired"
