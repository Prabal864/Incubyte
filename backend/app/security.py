"""Password hashing and JWT helpers. Pure functions: no database or HTTP concerns."""

from datetime import datetime, timedelta

import bcrypt
import jwt

from app.errors import AuthenticationError

# bcrypt only considers the first 72 bytes of a password; longer inputs are rejected upstream.
BCRYPT_MAX_BYTES = 72


def hash_password(password: str, rounds: int = 12) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt(rounds=rounds)).decode()


def verify_password(password: str, password_hash: str) -> bool:
    encoded = password.encode()
    if len(encoded) > BCRYPT_MAX_BYTES:
        return False
    return bcrypt.checkpw(encoded, password_hash.encode())


def create_access_token(
    *, subject: str, secret: str, algorithm: str, expires_in: timedelta, now: datetime
) -> str:
    payload = {
        "sub": subject,
        "iat": int(now.timestamp()),
        "exp": int((now + expires_in).timestamp()),
    }
    return jwt.encode(payload, secret, algorithm=algorithm)


def decode_access_token(*, token: str, secret: str, algorithm: str, now: datetime) -> str:
    """Validates signature and expiry (against the injected clock) and returns the subject."""
    try:
        payload = jwt.decode(
            token,
            secret,
            algorithms=[algorithm],
            options={"require": ["sub", "exp"], "verify_exp": False, "verify_iat": False},
        )
    except jwt.InvalidTokenError as exc:
        raise AuthenticationError("Invalid authentication token") from exc

    if payload["exp"] <= int(now.timestamp()):
        raise AuthenticationError("Token has expired")
    return str(payload["sub"])
