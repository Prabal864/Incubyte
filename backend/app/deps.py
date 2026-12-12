"""FastAPI dependencies for authentication and authorisation."""

from fastapi import Depends, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.clock import Clock, get_clock
from app.config import Settings
from app.database import get_db
from app.errors import AuthenticationError, PermissionDeniedError
from app.models import Role, User
from app.security import decode_access_token
from app.services.auth_service import AuthService

_bearer = HTTPBearer(auto_error=False)


def get_app_settings(request: Request) -> Settings:
    return request.app.state.settings


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_app_settings),
    clock: Clock = Depends(get_clock),
) -> User:
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise AuthenticationError("Authentication required")

    subject = decode_access_token(
        token=credentials.credentials,
        secret=settings.jwt_secret,
        algorithm=settings.jwt_algorithm,
        now=clock.now(),
    )
    # The role is always read from the database, so demoting a user takes effect immediately.
    user = AuthService(db).get_user(int(subject)) if subject.isdigit() else None
    if user is None:
        raise AuthenticationError("Invalid authentication token")
    return user


def require_admin(user: User = Depends(get_current_user)) -> User:
    if user.role != Role.ADMIN:
        raise PermissionDeniedError("Admin privileges are required")
    return user
