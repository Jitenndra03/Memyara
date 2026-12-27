from datetime import UTC, datetime, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.errors import AppError
from app.core.security import (
    SlidingWindowRateLimiter,
    constant_time_equals,
    generate_token,
    hash_password,
    hash_token,
    normalize_email,
    verify_password,
)
from app.models import AdminSession, AdminUser

_settings = get_settings()
login_rate_limiter = SlidingWindowRateLimiter(
    max_attempts=_settings.login_rate_limit_max,
    window_seconds=_settings.login_rate_limit_window_seconds,
)


def _utcnow() -> datetime:
    return datetime.now(UTC)


def _as_utc(value: datetime) -> datetime:
    if value.tzinfo is None:
        return value.replace(tzinfo=UTC)
    return value.astimezone(UTC)


def create_admin_user(db: Session, email: str, password: str) -> AdminUser:
    normalized = normalize_email(email)
    existing = db.scalar(select(AdminUser).where(AdminUser.email == normalized))
    if existing is not None:
        raise AppError("email_exists", "An administrator with that email already exists.", 409)
    user = AdminUser(
        email=normalized,
        password_hash=hash_password(password),
        is_active=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def authenticate_admin(
    db: Session, *, email: str, password: str, client_ip: str
) -> tuple[AdminUser, AdminSession, str, str]:
    normalized = normalize_email(email)
    rate_key = f"{client_ip}:{normalized}"
    if not login_rate_limiter.allow(rate_key):
        raise AppError(
            "rate_limited",
            "Too many sign-in attempts. Please wait a few minutes and try again.",
            429,
        )

    user = db.scalar(select(AdminUser).where(AdminUser.email == normalized))
    if user is None or not user.is_active or not verify_password(password, user.password_hash):
        raise AppError("invalid_credentials", "Invalid email or password.", 401)

    login_rate_limiter.reset(rate_key)
    raw_session_token = generate_token(32)
    raw_csrf_token = generate_token(24)
    ttl_hours = get_settings().session_ttl_hours
    session = AdminSession(
        admin_user_id=user.id,
        token_hash=hash_token(raw_session_token),
        csrf_token_hash=hash_token(raw_csrf_token),
        expires_at=_utcnow() + timedelta(hours=ttl_hours),
    )
    db.add(session)
    db.commit()
    db.refresh(session)
    return user, session, raw_session_token, raw_csrf_token


def resolve_session(db: Session, raw_session_token: str | None) -> tuple[AdminUser, AdminSession]:
    if not raw_session_token:
        raise AppError("unauthenticated", "Authentication required.", 401)
    token_hash = hash_token(raw_session_token)
    session = db.scalar(select(AdminSession).where(AdminSession.token_hash == token_hash))
    if session is None or session.revoked_at is not None:
        raise AppError("unauthenticated", "Authentication required.", 401)
    if _as_utc(session.expires_at) <= _utcnow():
        raise AppError("session_expired", "Session expired. Please sign in again.", 401)
    user = db.get(AdminUser, session.admin_user_id)
    if user is None or not user.is_active:
        raise AppError("unauthenticated", "Authentication required.", 401)
    return user, session


def rotate_csrf_token(db: Session, session: AdminSession) -> str:
    raw_csrf = generate_token(24)
    session.csrf_token_hash = hash_token(raw_csrf)
    db.commit()
    return raw_csrf


def verify_csrf_token(session: AdminSession, supplied_token: str | None) -> None:
    if not supplied_token:
        raise AppError("csrf_missing", "Missing CSRF token.", 403)
    if not constant_time_equals(session.csrf_token_hash, hash_token(supplied_token)):
        raise AppError("csrf_invalid", "Invalid CSRF token.", 403)


def revoke_session(db: Session, raw_session_token: str | None) -> None:
    if not raw_session_token:
        return
    token_hash = hash_token(raw_session_token)
    session = db.scalar(select(AdminSession).where(AdminSession.token_hash == token_hash))
    if session is not None and session.revoked_at is None:
        session.revoked_at = _utcnow()
        db.commit()
