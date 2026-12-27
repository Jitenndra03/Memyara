from fastapi import APIRouter

from app.api.v1.routes.admin import router as admin_router
from app.api.v1.routes.auth import router as auth_router
from app.api.v1.routes.catalog import router as catalog_router
from app.api.v1.routes.health import router as health_router
from app.api.v1.routes.storefront import router as storefront_router

router = APIRouter()
router.include_router(health_router, tags=["health"])
router.include_router(storefront_router, tags=["storefront"])
router.include_router(auth_router, tags=["auth"])
router.include_router(catalog_router, tags=["catalog"])
router.include_router(admin_router, tags=["admin"])
