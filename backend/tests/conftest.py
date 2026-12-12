"""Shared pytest fixtures.

Each test gets its own SQLite file in a temp directory (a real on-disk database, not in-memory)
and a controllable clock, so tests are isolated and deterministic.
"""

from collections.abc import Iterator
from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient

from app.clock import get_clock
from app.config import Settings
from app.main import create_app

FIXED_NOW = datetime(2030, 1, 15, 12, 0, tzinfo=UTC)


class FixedClock:
    """Test clock that can be moved forward to simulate the passage of time."""

    def __init__(self, now: datetime) -> None:
        self._now = now

    def now(self) -> datetime:
        return self._now

    def advance(self, delta: timedelta) -> None:
        self._now += delta


@pytest.fixture
def clock() -> FixedClock:
    return FixedClock(FIXED_NOW)


@pytest.fixture
def settings(tmp_path) -> Settings:
    return Settings(
        database_url=f"sqlite:///{tmp_path / 'test.db'}",
        jwt_secret="test-secret-that-is-at-least-32-bytes-long",
        bcrypt_rounds=4,
        admin_email="admin@example.com",
        admin_password="Admin@12345",
        admin_name="Admin",
    )


@pytest.fixture
def client(settings: Settings, clock: FixedClock) -> Iterator[TestClient]:
    app = create_app(settings)
    app.dependency_overrides[get_clock] = lambda: clock
    with TestClient(app) as test_client:
        yield test_client
