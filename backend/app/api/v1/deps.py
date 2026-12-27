from dataclasses import dataclass

from fastapi import Depends, Request
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.errors import AppError
from app.db.session import get_db
from app.models import AdminSession, AdminUser
from app.services.auth import resolve_session, verify_csrf_token


@dataclass(frozen=True)
class AdminContext:
    user: AdminUser
    session: AdminSession


def get_current_admin(
    request: Request,
    db: Session = Depends(get_db),
) -> AdminContext:
    settings = get_settings()
    raw_token = request.cookies.get(settings.session_cookie_name)
    user, session = resolve_session(db, raw_token)
    return AdminContext(user=user, session=session)


def require_csrf(
    request: Request,
    ctx: AdminContext = Depends(get_current_admin),
) -> AdminContext:
    settings = get_settings()
    origin = request.headers.get("origin")
    if origin:
        normalized_origin = origin.rstrip("/")
        allowed = {o.rstrip("/") for o in settings.api_cors_origins}
        if settings.public_base_url:
            allowed.add(settings.public_base_url.rstrip("/"))
        if allowed and normalized_origin not in allowed:
            raise AppError("forbidden_origin", "Cross-origin mutation rejected.", 403)
    supplied_csrf = request.headers.get("x-csrf-token")
    verify_csrf_token(ctx.session, supplied_csrf)
    return ctx
