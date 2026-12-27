import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

StockStatus = Literal["in_stock", "low_stock", "out_of_stock"]
SortOption = Literal["newest", "price_asc", "price_desc"]


class CategorySummary(BaseModel):
    id: uuid.UUID
    name: str
    slug: str
    description: str | None = None
    image_key: str | None = None
    image_url: str | None = None
    sort_order: int = 0
    is_active: bool = True
    product_count: int = 0


class ProductImageOut(BaseModel):
    id: uuid.UUID
    object_key: str
    url: str
    alt_text: str
    sort_order: int
    is_primary: bool
    content_type: str
    byte_size: int
    width: int | None = None
    height: int | None = None


class PublicProductListItem(BaseModel):
    id: uuid.UUID
    name: str
    slug: str
    description: str
    price_paise: int
    original_price_paise: int | None = None
    stock_quantity: int
    low_stock_threshold: int
    stock_status: StockStatus
    category: CategorySummary | None = None
    primary_image: ProductImageOut | None = None
    created_at: datetime


class PublicProductDetail(BaseModel):
    id: uuid.UUID
    name: str
    slug: str
    description: str
    price_paise: int
    original_price_paise: int | None = None
    sku: str | None = None
    stock_quantity: int
    low_stock_threshold: int
    stock_status: StockStatus
    seo_title: str | None = None
    seo_description: str | None = None
    category: CategorySummary | None = None
    images: list[ProductImageOut] = Field(default_factory=list)
    related_products: list[PublicProductListItem] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime


class PaginatedResponse(BaseModel):
    items: list
    page: int
    page_size: int
    total: int


class LoginRequest(BaseModel):
    email: str = Field(min_length=3, max_length=255)
    password: str = Field(min_length=1, max_length=256)


class AdminProfileOut(BaseModel):
    id: uuid.UUID
    email: str
    is_active: bool
    csrf_token: str


class CartValidateItemRequest(BaseModel):
    product_id: uuid.UUID
    quantity: int = Field(gt=0, le=99)
    expected_price_paise: int | None = Field(default=None, ge=0)


class CartValidateRequest(BaseModel):
    items: list[CartValidateItemRequest] = Field(min_length=1, max_length=50)

    @field_validator("items")
    @classmethod
    def ensure_unique_product_ids(
        cls, items: list[CartValidateItemRequest]
    ) -> list[CartValidateItemRequest]:
        seen: set[uuid.UUID] = set()
        for item in items:
            if item.product_id in seen:
                raise ValueError("Duplicate product_id in cart validation request.")
            seen.add(item.product_id)
        return items


CartItemStatus = Literal[
    "available",
    "price_changed",
    "stock_changed",
    "unavailable",
    "out_of_stock",
]


class CartValidateItemResponse(BaseModel):
    product_id: uuid.UUID
    slug: str | None = None
    name: str | None = None
    requested_quantity: int
    available_quantity: int
    unit_price_paise: int | None = None
    expected_price_paise: int | None = None
    line_total_paise: int
    status: CartItemStatus
    message: str | None = None
    image_url: str | None = None


class CartValidateResponse(BaseModel):
    valid: bool
    has_changes: bool
    items: list[CartValidateItemResponse]
    total_paise: int
    total_quantity: int


class CategoryWriteRequest(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    slug: str | None = Field(default=None, max_length=140)
    description: str | None = Field(default=None, max_length=2000)
    image_key: str | None = Field(default=None, max_length=255)
    sort_order: int = 0
    is_active: bool = True


class AdminProductCreateRequest(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    slug: str | None = Field(default=None, max_length=220)
    description: str = Field(min_length=1, max_length=5000)
    price_paise: int = Field(ge=0)
    original_price_paise: int | None = Field(default=None, ge=0)
    sku: str | None = Field(default=None, max_length=80)
    category_id: uuid.UUID | None = None
    is_active: bool = False
    initial_stock: int = Field(default=0, ge=0)
    low_stock_threshold: int = Field(default=5, ge=0)
    seo_title: str | None = Field(default=None, max_length=70)
    seo_description: str | None = Field(default=None, max_length=180)


class AdminProductUpdateRequest(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    slug: str | None = Field(default=None, max_length=220)
    description: str = Field(min_length=1, max_length=5000)
    price_paise: int = Field(ge=0)
    original_price_paise: int | None = Field(default=None, ge=0)
    sku: str | None = Field(default=None, max_length=80)
    category_id: uuid.UUID | None = None
    is_active: bool
    low_stock_threshold: int = Field(ge=0)
    seo_title: str | None = Field(default=None, max_length=70)
    seo_description: str | None = Field(default=None, max_length=180)


class AdminProductOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    slug: str
    description: str
    price_paise: int
    original_price_paise: int | None = None
    sku: str | None = None
    category_id: uuid.UUID | None = None
    category_name: str | None = None
    is_active: bool
    stock_quantity: int
    low_stock_threshold: int
    stock_status: StockStatus
    seo_title: str | None = None
    seo_description: str | None = None
    images: list[ProductImageOut] = Field(default_factory=list)
    primary_image_url: str | None = None
    created_at: datetime
    updated_at: datetime


class ProductImageAttachRequest(BaseModel):
    object_key: str = Field(min_length=1, max_length=255)
    alt_text: str = Field(min_length=1, max_length=250)
    sort_order: int = 0
    is_primary: bool = False


class ProductImageUpdateRequest(BaseModel):
    alt_text: str | None = Field(default=None, min_length=1, max_length=250)
    sort_order: int | None = None
    is_primary: bool | None = None


class InventoryAdjustmentRequest(BaseModel):
    product_id: uuid.UUID
    change_amount: int
    reason: str = Field(min_length=1, max_length=300)
    request_key: uuid.UUID

    @field_validator("change_amount")
    @classmethod
    def nonzero(cls, value: int) -> int:
        if value == 0:
            raise ValueError("change_amount must be non-zero.")
        return value

    @field_validator("reason")
    @classmethod
    def strip_reason(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("reason must not be blank.")
        return stripped


class InventoryMovementOut(BaseModel):
    id: uuid.UUID
    product_id: uuid.UUID
    product_name: str
    product_sku: str | None = None
    admin_user_id: uuid.UUID
    admin_email: str
    previous_quantity: int
    change_amount: int
    new_quantity: int
    reason: str
    request_key: uuid.UUID
    created_at: datetime


class InventoryAdjustmentResponse(BaseModel):
    movement: InventoryMovementOut
    stock_quantity: int
    stock_status: StockStatus
    idempotent_replay: bool = False


class InventoryOverviewOut(BaseModel):
    total_products: int
    active_products: int
    inactive_products: int
    total_categories: int
    in_stock_count: int
    low_stock_count: int
    out_of_stock_count: int
    total_units: int


class UploadAssetOut(BaseModel):
    id: uuid.UUID
    object_key: str
    url: str
    content_type: str
    byte_size: int
    width: int | None = None
    height: int | None = None
