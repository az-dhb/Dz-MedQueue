import hashlib
import hmac
import secrets
from datetime import datetime, timedelta, timezone

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError

from app.core.config import settings

_hasher = PasswordHasher()


def hash_password(password: str) -> str:
    return _hasher.hash(password)


def verify_password(password: str, hashed_password: str) -> bool:
    try:
        return _hasher.verify(hashed_password, password)
    except (VerificationError, InvalidHashError):
        return False


def create_access_token(user_id: int, role: str) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(user_id),
        "role": role,  # informatif pour le frontend : le serveur relit le rôle en base
        "iat": now,
        "exp": now + timedelta(minutes=settings.access_token_expire_minutes),
    }
    return jwt.encode(payload, settings.secret_key, algorithm=settings.jwt_algorithm)


def decode_access_token(token: str) -> dict:
    """Lève jwt.PyJWTError si le token est invalide, expiré ou mal signé."""
    return jwt.decode(
        token,
        settings.secret_key,
        algorithms=[settings.jwt_algorithm],
        options={"require": ["exp", "sub"]},
    )


def create_qr_token(ticket_id: int) -> str:
    """Create a signed QR token for a ticket."""
    nonce = secrets.token_urlsafe(16)
    payload = f"{ticket_id}:{nonce}"

    signature = hmac.new(
        settings.secret_key.encode("utf-8"),
        payload.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()

    return f"{payload}:{signature}"


def verify_qr_token(token: str, expected_ticket_id: int) -> bool:
    """Verify that a QR token is authentic and belongs to the expected ticket."""
    try:
        ticket_id, nonce, signature = token.split(":", 2)

        if int(ticket_id) != expected_ticket_id:
            return False

        payload = f"{ticket_id}:{nonce}"

        expected_signature = hmac.new(
            settings.secret_key.encode("utf-8"),
            payload.encode("utf-8"),
            hashlib.sha256,
        ).hexdigest()

        return hmac.compare_digest(signature, expected_signature)

    except (ValueError, TypeError):
        return False
