import pytest

from tests.helpers import admin_headers, create_event, event_payload, user_headers


@pytest.fixture
def admin(client):
    return admin_headers(client)


@pytest.fixture
def user(client):
    return user_headers(client)


class TestCreateEvent:
    def test_admin_creates_event_with_all_fields(self, client, admin):
        response = client.post("/api/events", json=event_payload(code="rock-2030"), headers=admin)

        assert response.status_code == 201
        event = response.json()
        assert isinstance(event["id"], int)
        assert event["code"] == "ROCK-2030"
        assert event["name"] == "Rock Night"
        assert event["venue"] == "Jawaharlal Nehru Stadium, Delhi"
        assert event["category"] == "concert"
        assert event["starts_at"] == "2030-03-01T14:00:00Z"
        assert event["ticket_price"] == 1499.5
        assert event["seats_available"] == 100

    def test_requires_authentication(self, client):
        response = client.post("/api/events", json=event_payload())

        assert response.status_code == 401

    def test_requires_admin_role(self, client, user):
        response = client.post("/api/events", json=event_payload(), headers=user)

        assert response.status_code == 403
        assert response.json()["error"]["message"] == "Admin privileges are required"

    def test_rejects_duplicate_event_code_case_insensitively(self, client, admin):
        create_event(client, admin, code="ROCK-2030")

        response = client.post("/api/events", json=event_payload(code="rock-2030"), headers=admin)

        assert response.status_code == 409
        assert response.json()["error"]["message"] == "Event code 'ROCK-2030' already exists"

    @pytest.mark.parametrize(
        ("overrides", "field"),
        [
            ({"code": ""}, "code"),
            ({"code": "has spaces"}, "code"),
            ({"name": ""}, "name"),
            ({"venue": ""}, "venue"),
            ({"category": "opera-on-ice"}, "category"),
            ({"ticket_price": "-1"}, "ticket_price"),
            ({"ticket_price": "10.999"}, "ticket_price"),
            ({"seats_available": -5}, "seats_available"),
            ({"seats_available": 2.5}, "seats_available"),
            ({"starts_at": "2030-03-01T19:30:00"}, "starts_at"),
            ({"starts_at": "not-a-date"}, "starts_at"),
        ],
    )
    def test_rejects_invalid_fields(self, client, admin, overrides, field):
        response = client.post("/api/events", json=event_payload(**overrides), headers=admin)

        assert response.status_code == 422
        assert any(d["field"] == field for d in response.json()["error"]["details"])

    def test_rejects_event_in_the_past(self, client, admin):
        response = client.post(
            "/api/events", json=event_payload(starts_at="2029-12-31T10:00:00Z"), headers=admin
        )

        assert response.status_code == 422
        assert response.json()["error"]["message"] == "starts_at: must be in the future"


class TestListEvents:
    def test_requires_authentication(self, client):
        assert client.get("/api/events").status_code == 401

    def test_lists_only_upcoming_events_sorted_by_start(self, client, admin, user, clock):
        from datetime import timedelta

        create_event(client, admin, code="LATER", starts_at="2030-06-01T10:00:00Z")
        create_event(client, admin, code="SOON", starts_at="2030-01-20T10:00:00Z")
        create_event(client, admin, code="PASSED", starts_at="2030-01-16T10:00:00Z")
        clock.advance(timedelta(days=2))  # "PASSED" is now in the past

        response = client.get("/api/events", headers=user)

        assert response.status_code == 200
        assert [e["code"] for e in response.json()] == ["SOON", "LATER"]


class TestGetEvent:
    def test_returns_event_by_id(self, client, admin, user):
        event = create_event(client, admin)

        response = client.get(f"/api/events/{event['id']}", headers=user)

        assert response.status_code == 200
        assert response.json() == event

    def test_returns_404_for_unknown_event(self, client, user):
        response = client.get("/api/events/9999", headers=user)

        assert response.status_code == 404
        assert response.json()["error"]["message"] == "Event 9999 not found"


class TestUpdateEvent:
    def test_admin_updates_selected_fields(self, client, admin):
        event = create_event(client, admin)

        response = client.put(
            f"/api/events/{event['id']}",
            json={"name": "Rock Night Reloaded", "ticket_price": "999"},
            headers=admin,
        )

        assert response.status_code == 200
        updated = response.json()
        assert updated["name"] == "Rock Night Reloaded"
        assert updated["ticket_price"] == 999.0
        assert updated["venue"] == event["venue"]
        assert updated["seats_available"] == event["seats_available"]

    def test_requires_admin_role(self, client, admin, user):
        event = create_event(client, admin)

        response = client.put(f"/api/events/{event['id']}", json={"name": "X"}, headers=user)

        assert response.status_code == 403

    def test_returns_404_for_unknown_event(self, client, admin):
        response = client.put("/api/events/9999", json={"name": "X"}, headers=admin)

        assert response.status_code == 404
        assert response.json()["error"]["code"] == "NOT_FOUND"

    def test_rejects_code_already_used_by_another_event(self, client, admin):
        create_event(client, admin, code="TAKEN")
        event = create_event(client, admin, code="MINE")

        response = client.put(f"/api/events/{event['id']}", json={"code": "taken"}, headers=admin)

        assert response.status_code == 409
        assert response.json()["error"]["message"] == "Event code 'TAKEN' already exists"

    def test_allows_keeping_its_own_code(self, client, admin):
        event = create_event(client, admin, code="MINE")

        response = client.put(f"/api/events/{event['id']}", json={"code": "MINE"}, headers=admin)

        assert response.status_code == 200

    def test_rejects_moving_event_into_the_past(self, client, admin):
        event = create_event(client, admin)

        response = client.put(
            f"/api/events/{event['id']}", json={"starts_at": "2020-01-01T00:00:00Z"}, headers=admin
        )

        assert response.status_code == 422

    def test_rejects_seat_changes_which_must_go_through_add_seats(self, client, admin):
        event = create_event(client, admin)

        response = client.put(
            f"/api/events/{event['id']}", json={"seats_available": 5000}, headers=admin
        )

        assert response.status_code == 422

    def test_rejects_empty_update(self, client, admin):
        event = create_event(client, admin)

        response = client.put(f"/api/events/{event['id']}", json={}, headers=admin)

        assert response.status_code == 422


class TestDeleteEvent:
    def test_admin_deletes_event(self, client, admin):
        event = create_event(client, admin)

        response = client.delete(f"/api/events/{event['id']}", headers=admin)

        assert response.status_code == 204
        assert client.get(f"/api/events/{event['id']}", headers=admin).status_code == 404

    def test_requires_admin_role(self, client, admin, user):
        event = create_event(client, admin)

        assert client.delete(f"/api/events/{event['id']}", headers=user).status_code == 403

    def test_returns_404_for_unknown_event(self, client, admin):
        response = client.delete("/api/events/9999", headers=admin)

        assert response.status_code == 404
        assert response.json()["error"]["code"] == "NOT_FOUND"

    def test_frees_the_event_code_for_reuse(self, client, admin):
        event = create_event(client, admin, code="REUSE")
        client.delete(f"/api/events/{event['id']}", headers=admin)

        response = client.post("/api/events", json=event_payload(code="REUSE"), headers=admin)

        assert response.status_code == 201
