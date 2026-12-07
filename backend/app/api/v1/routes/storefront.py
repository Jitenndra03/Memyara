from fastapi import APIRouter

from app.core.config import get_settings

router = APIRouter(prefix="/storefront")


@router.get("/config", summary="Get public storefront configuration")
def storefront_config() -> dict[str, str]:
    settings = get_settings()
    return {
        "store_name": settings.store_name,
        "whatsapp_number": settings.whatsapp_number,
        "public_base_url": settings.public_base_url.rstrip("/"),
    }
