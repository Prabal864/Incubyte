from datetime import timedelta

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.clock import Clock, get_clock
from app.config import Settings
from app.database import get_db
from app.deps import get_app_settings, get_current_user
from app.models import User
from app.schemas import LoginRequest, RegisterRequest, TokenResponse, UserOut
from app.security import create_access_token
from app.services.auth_service import AuthService

router = APIRouter(prefix="/api/auth", tags=["auth"])


def _issue_token(user: User, settings: Settings, clock: Clock) -> TokenResponse:
    token = create_access_token(
        subject=str(user.id),
        secret=settings.jwt_secret,
        algorithm=settings.jwt_algorithm,
        expires_in=timedelta(minutes=settings.jwt_expires_minutes),
        now=clock.now(),
    )
    return TokenResponse(access_token=token, user=UserOut.model_validate(user))


@router.post("/register", status_code=status.HTTP_201_CREATED, response_model=TokenResponse)
def register(
    payload: RegisterRequest,
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_app_settings),
    clock: Clock = Depends(get_clock),
) -> TokenResponse:
    service = AuthService(db, password_rounds=settings.bcrypt_rounds)
    user = service.register(email=payload.email, password=payload.password, name=payload.name)
    return _issue_token(user, settings, clock)


@router.post("/login", response_model=TokenResponse)
def login(
    payload: LoginRequest,
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_app_settings),
    clock: Clock = Depends(get_clock),
) -> TokenResponse:
    user = AuthService(db).authenticate(email=payload.email, password=payload.password)
    return _issue_token(user, settings, clock)


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)) -> User:
    return user
