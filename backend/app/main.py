"""Application factory."""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import Settings, get_settings
from app.database import Database
from app.errors import register_error_handlers
from app.routers import auth
from app.services.auth_service import AuthService


def _seed_admin(settings: Settings, database: Database) -> None:
    if not (settings.admin_email and settings.admin_password):
        return
    with database.session_factory() as session:
        AuthService(session, password_rounds=settings.bcrypt_rounds).ensure_admin(
            email=settings.admin_email,
            password=settings.admin_password,
            name=settings.admin_name,
        )


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or get_settings()
    database = Database(settings.database_url)

    @asynccontextmanager
    async def lifespan(_: FastAPI) -> AsyncIterator[None]:
        database.create_schema()
        _seed_admin(settings, database)
        yield
        database.dispose()

    app = FastAPI(title="Event Ticket Booking API", version="0.1.0", lifespan=lifespan)
    app.state.settings = settings
    app.state.database = database

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=False,
        allow_methods=["*"],
        allow_headers=["Authorization", "Content-Type"],
    )
    register_error_handlers(app)
    app.include_router(auth.router)

    @app.get("/api/health", tags=["health"])
    def health() -> dict[str, str]:
        return {"status": "ok"}

    return app


app = create_app()
