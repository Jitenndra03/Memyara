from fastapi import APIRouter

from app.api.v1.routes.health import router as health_router
from app.api.v1.routes.storefront import router as storefront_router

router = APIRouter()
router.include_router(health_router, tags=["health"])
router.include_router(storefront_router, tags=["storefront"])
