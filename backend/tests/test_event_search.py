import pytest

from tests.helpers import admin_headers, create_event, user_headers


@pytest.fixture
def user(client):
    """Seeds a small catalogue, then returns headers for a regular user."""
    admin = admin_headers(client)
    create_event(
        client,
        admin,
        code="ROCK",
        name="Rock Night",
        venue="Delhi Arena",
        category="concert",
        starts_at="2030-02-01T18:00:00Z",
        ticket_price="1500",
    )
    create_event(
        client,
        admin,
        code="JAZZ",
        name="Jazz Evening",
        venue="Mumbai Hall",
        category="concert",
        starts_at="2030-03-10T18:00:00Z",
        ticket_price="800",
    )
    create_event(
        client,
        admin,
        code="PYCON",
        name="PyCon India",
        venue="Delhi Convention Centre",
        category="conference",
        starts_at="2030-04-05T09:00:00Z",
        ticket_price="3000",
    )
    create_event(
        client,
        admin,
        code="IPL",
        name="IPL Final",
        venue="Wankhede Stadium, Mumbai",
        category="sports",
        starts_at="2030-05-20T14:00:00Z",
        ticket_price="2500",
    )
    return user_headers(client)


def search(client, headers, **params) -> list[str]:
    response = client.get("/api/events/search", params=params, headers=headers)
    assert response.status_code == 200, response.text
    return [event["code"] for event in response.json()]


def test_requires_authentication(client):
    assert client.get("/api/events/search").status_code == 401


def test_without_filters_returns_all_upcoming_events(client, user):
    assert search(client, user) == ["ROCK", "JAZZ", "PYCON", "IPL"]


def test_by_name_is_partial_and_case_insensitive(client, user):
    assert search(client, user, name="rOcK") == ["ROCK"]


def test_by_venue_is_partial_and_case_insensitive(client, user):
    assert search(client, user, venue="mumbai") == ["JAZZ", "IPL"]


def test_by_category(client, user):
    assert search(client, user, category="concert") == ["ROCK", "JAZZ"]


def test_by_date_range_is_inclusive_of_both_days(client, user):
    assert search(client, user, date_from="2030-03-10", date_to="2030-04-05") == ["JAZZ", "PYCON"]


def test_by_price_range_is_inclusive(client, user):
    assert search(client, user, min_price="800", max_price="1500") == ["ROCK", "JAZZ"]


def test_combines_filters_with_and(client, user):
    assert search(client, user, venue="delhi", category="conference") == ["PYCON"]


def test_excludes_past_events(client, user, clock):
    from datetime import timedelta

    clock.advance(timedelta(days=30))  # 2030-02-14: ROCK has already happened

    assert search(client, user, category="concert") == ["JAZZ"]


def test_treats_like_wildcards_literally(client, user):
    assert search(client, user, name="%") == []


@pytest.mark.parametrize(
    "params",
    [
        {"min_price": "2000", "max_price": "100"},
        {"date_from": "2030-05-01", "date_to": "2030-01-01"},
        {"category": "opera-on-ice"},
        {"min_price": "-1"},
    ],
)
def test_rejects_invalid_filters(client, user, params):
    response = client.get("/api/events/search", params=params, headers=user)

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"
