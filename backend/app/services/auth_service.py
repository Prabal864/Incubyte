"""User registration, authentication and admin bootstrap."""

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.errors import AuthenticationError, ConflictError
from app.models import Role, User
from app.security import hash_password, verify_password

INVALID_CREDENTIALS = "Invalid email or password"


class AuthService:
    def __init__(self, session: Session, password_rounds: int = 12) -> None:
        self._session = session
        self._password_rounds = password_rounds

    def register(self, *, email: str, password: str, name: str) -> User:
        if self._find_by_email(email) is not None:
            raise ConflictError("Email is already registered")
        user = self._new_user(email=email, password=password, name=name, role=Role.USER)
        self._session.add(user)
        try:
            self._session.commit()
        except IntegrityError as exc:  # concurrent registration with the same email
            self._session.rollback()
            raise ConflictError("Email is already registered") from exc
        return user

    def authenticate(self, *, email: str, password: str) -> User:
        user = self._find_by_email(email)
        if user is None or not verify_password(password, user.password_hash):
            raise AuthenticationError(INVALID_CREDENTIALS)
        return user

    def get_user(self, user_id: int) -> User | None:
        return self._session.get(User, user_id)

    def ensure_admin(self, *, email: str, password: str, name: str) -> None:
        """Idempotently creates the bootstrap admin. Existing accounts are left untouched."""
        email = email.strip().lower()
        if self._find_by_email(email) is not None:
            return
        self._session.add(
            self._new_user(email=email, password=password, name=name, role=Role.ADMIN)
        )
        self._session.commit()

    def _new_user(self, *, email: str, password: str, name: str, role: Role) -> User:
        password_hash = hash_password(password, self._password_rounds)
        return User(email=email, name=name, password_hash=password_hash, role=role)

    def _find_by_email(self, email: str) -> User | None:
        return self._session.scalar(select(User).where(User.email == email))
