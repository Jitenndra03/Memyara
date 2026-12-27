from fastapi import APIRouter, Depends, Request, Response
from sqlalchemy.orm import Session

from app.api.v1.deps import AdminContext, get_current_admin, require_csrf
from app.core.config import get_settings
from app.db.session import get_db
from app.schemas.api import AdminProfileOut, LoginRequest
from app.services.auth import authenticate_admin, revoke_session, rotate_csrf_token

router = APIRouter(prefix="/auth")


@router.post("/login", response_model=AdminProfileOut)
def login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> AdminProfileOut:
    settings = get_settings()
    client_ip = request.client.host if request.client else "unknown"
    user, _session, raw_token, raw_csrf = authenticate_admin(
        db,
        email=payload.email,
        password=payload.password,
        client_ip=client_ip,
    )
    response.set_cookie(
        key=settings.session_cookie_name,
        value=raw_token,
        httponly=True,
        samesite="lax",
        secure=settings.session_cookie_secure,
        max_age=settings.session_ttl_hours * 3600,
        path="/",
    )
    return AdminProfileOut(
        id=user.id,
        email=user.email,
        is_active=user.is_active,
        csrf_token=raw_csrf,
    )


@router.post("/logout")
def logout(
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
    _ctx: AdminContext = Depends(require_csrf),
) -> dict[str, str]:
    settings = get_settings()
    revoke_session(db, request.cookies.get(settings.session_cookie_name))
    response.delete_cookie(key=settings.session_cookie_name, path="/")
    return {"status": "ok"}


@router.get("/me", response_model=AdminProfileOut)
def me(
    db: Session = Depends(get_db),
    ctx: AdminContext = Depends(get_current_admin),
) -> AdminProfileOut:
    csrf_token = rotate_csrf_token(db, ctx.session)
    return AdminProfileOut(
        id=ctx.user.id,
        email=ctx.user.email,
        is_active=ctx.user.is_active,
        csrf_token=csrf_token,
    )
