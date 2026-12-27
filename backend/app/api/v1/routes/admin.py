import uuid
from datetime import datetime

from fastapi import APIRouter, Depends, File, Query, Response, UploadFile
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload, selectinload

from app.api.v1.deps import AdminContext, get_current_admin, require_csrf
from app.core.errors import AppError
from app.core.security import slugify
from app.db.session import get_db
from app.models import Category, InventoryMovement, Product, ProductImage, UploadedAsset
from app.schemas.api import (
    AdminProductCreateRequest,
    AdminProductOut,
    AdminProductUpdateRequest,
    CategorySummary,
    CategoryWriteRequest,
    InventoryAdjustmentRequest,
    InventoryAdjustmentResponse,
    InventoryOverviewOut,
    PaginatedResponse,
    ProductImageAttachRequest,
    ProductImageOut,
    ProductImageUpdateRequest,
    UploadAssetOut,
)
from app.services.inventory import adjust_stock, compute_stock_status
from app.services.serializers import (
    serialize_admin_product,
    serialize_category,
    serialize_image,
    serialize_movement,
)
from app.services.storage import LocalStorageAdapter, media_url_for

router = APIRouter(prefix="/admin")


def _no_store(response: Response) -> None:
    response.headers["Cache-Control"] = "no-store"


def _stock_filter_clause(stock_status: str | None):
    if stock_status == "out_of_stock":
        return Product.stock_quantity == 0
    if stock_status == "low_stock":
        return (Product.stock_quantity > 0) & (
            Product.stock_quantity <= Product.low_stock_threshold
        )
    if stock_status == "in_stock":
        return Product.stock_quantity > Product.low_stock_threshold
    return None


@router.get("/overview", response_model=InventoryOverviewOut)
def admin_overview(
    response: Response,
    db: Session = Depends(get_db),
    _ctx: AdminContext = Depends(get_current_admin),
) -> InventoryOverviewOut:
    _no_store(response)
    products = db.scalars(select(Product)).all()
    total_categories = int(db.scalar(select(func.count(Category.id))) or 0)
    in_stock = 0
    low_stock = 0
    out_of_stock = 0
    total_units = 0
    active_count = 0
    for p in products:
        if p.is_active:
            active_count += 1
        total_units += p.stock_quantity
        status = compute_stock_status(p.stock_quantity, p.low_stock_threshold)
        if status == "out_of_stock":
            out_of_stock += 1
        elif status == "low_stock":
            low_stock += 1
        else:
            in_stock += 1
    return InventoryOverviewOut(
        total_products=len(products),
        active_products=active_count,
        inactive_products=len(products) - active_count,
        total_categories=total_categories,
        in_stock_count=in_stock,
        low_stock_count=low_stock,
        out_of_stock_count=out_of_stock,
        total_units=total_units,
    )


@router.get("/products", response_model=PaginatedResponse)
def list_admin_products(
    response: Response,
    q: str | None = Query(default=None, max_length=120),
    category: str | None = Query(default=None, max_length=140),
    status: str | None = Query(default=None),
    stock_status: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=24, ge=1, le=100),
    db: Session = Depends(get_db),
    _ctx: AdminContext = Depends(get_current_admin),
) -> PaginatedResponse:
    _no_store(response)
    filters = []
    if q and q.strip():
        like = f"%{q.strip()}%"
        filters.append(or_(Product.name.ilike(like), Product.sku.ilike(like), Product.slug.ilike(like)))
    if category and category.strip():
        cat = db.scalar(select(Category).where(Category.slug == category.strip()))
        if cat is None:
            return PaginatedResponse(items=[], page=page, page_size=page_size, total=0)
        filters.append(Product.category_id == cat.id)
    if status == "active":
        filters.append(Product.is_active.is_(True))
    elif status == "inactive":
        filters.append(Product.is_active.is_(False))
    stock_clause = _stock_filter_clause(stock_status)
    if stock_clause is not None:
        filters.append(stock_clause)

    total = int(db.scalar(select(func.count(Product.id)).where(*filters)) or 0)
    products = db.scalars(
        select(Product)
        .options(joinedload(Product.category), selectinload(Product.images))
        .where(*filters)
        .order_by(Product.created_at.desc(), Product.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).unique().all()
    return PaginatedResponse(
        items=[serialize_admin_product(p).model_dump() for p in products],
        page=page,
        page_size=page_size,
        total=total,
    )


@router.post("/products", response_model=AdminProductOut, status_code=201)
def create_admin_product(
    payload: AdminProductCreateRequest,
    response: Response,
    db: Session = Depends(get_db),
    ctx: AdminContext = Depends(require_csrf),
) -> AdminProductOut:
    _no_store(response)
    if payload.original_price_paise is not None and payload.original_price_paise < payload.price_paise:
        raise AppError(
            "invalid_price",
            "Original price must be greater than or equal to current price.",
            422,
        )
    if payload.category_id is not None and db.get(Category, payload.category_id) is None:
        raise AppError("not_found", "Selected category does not exist.", 404)

    slug = slugify(payload.slug or payload.name)
    sku = payload.sku.strip() if payload.sku and payload.sku.strip() else None

    product = Product(
        name=payload.name.strip(),
        slug=slug,
        description=payload.description.strip(),
        price_paise=payload.price_paise,
        original_price_paise=payload.original_price_paise,
        sku=sku,
        category_id=payload.category_id,
        is_active=payload.is_active,
        stock_quantity=payload.initial_stock,
        low_stock_threshold=payload.low_stock_threshold,
        seo_title=payload.seo_title.strip() if payload.seo_title else None,
        seo_description=payload.seo_description.strip() if payload.seo_description else None,
    )
    db.add(product)
    try:
        db.flush()
        if payload.initial_stock > 0:
            db.add(
                InventoryMovement(
                    product_id=product.id,
                    admin_user_id=ctx.user.id,
                    previous_quantity=0,
                    change_amount=payload.initial_stock,
                    new_quantity=payload.initial_stock,
                    reason="initial_stock",
                    request_key=uuid.uuid4(),
                )
            )
        db.commit()
    except IntegrityError:
        db.rollback()
        raise AppError(
            "product_conflict",
            "A product with that slug or SKU already exists.",
            409,
        )

    loaded = db.scalar(
        select(Product)
        .options(joinedload(Product.category), selectinload(Product.images))
        .where(Product.id == product.id)
    )
    return serialize_admin_product(loaded or product)


@router.get("/products/{product_id}", response_model=AdminProductOut)
def get_admin_product(
    product_id: uuid.UUID,
    response: Response,
    db: Session = Depends(get_db),
    _ctx: AdminContext = Depends(get_current_admin),
) -> AdminProductOut:
    _no_store(response)
    product = db.scalar(
        select(Product)
        .options(joinedload(Product.category), selectinload(Product.images))
        .where(Product.id == product_id)
    )
    if product is None:
        raise AppError("not_found", "Product not found.", 404)
    return serialize_admin_product(product)


@router.put("/products/{product_id}", response_model=AdminProductOut)
def update_admin_product(
    product_id: uuid.UUID,
    payload: AdminProductUpdateRequest,
    response: Response,
    db: Session = Depends(get_db),
    _ctx: AdminContext = Depends(require_csrf),
) -> AdminProductOut:
    _no_store(response)
    product = db.get(Product, product_id)
    if product is None:
        raise AppError("not_found", "Product not found.", 404)
    if payload.original_price_paise is not None and payload.original_price_paise < payload.price_paise:
        raise AppError(
            "invalid_price",
            "Original price must be greater than or equal to current price.",
            422,
        )
    if payload.category_id is not None and db.get(Category, payload.category_id) is None:
        raise AppError("not_found", "Selected category does not exist.", 404)

    product.name = payload.name.strip()
    if payload.slug:
        product.slug = slugify(payload.slug)
    product.description = payload.description.strip()
    product.price_paise = payload.price_paise
    product.original_price_paise = payload.original_price_paise
    product.sku = payload.sku.strip() if payload.sku and payload.sku.strip() else None
    product.category_id = payload.category_id
    product.is_active = payload.is_active
    product.low_stock_threshold = payload.low_stock_threshold
    product.seo_title = payload.seo_title.strip() if payload.seo_title else None
    product.seo_description = payload.seo_description.strip() if payload.seo_description else None

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise AppError(
            "product_conflict",
            "A product with that slug or SKU already exists.",
            409,
        )

    loaded = db.scalar(
        select(Product)
        .options(joinedload(Product.category), selectinload(Product.images))
        .where(Product.id == product.id)
    )
    return serialize_admin_product(loaded or product)


@router.delete("/products/{product_id}")
def delete_admin_product(
    product_id: uuid.UUID,
    response: Response,
    db: Session = Depends(get_db),
    _ctx: AdminContext = Depends(require_csrf),
) -> dict[str, str]:
    _no_store(response)
    product = db.scalar(
        select(Product).options(selectinload(Product.images)).where(Product.id == product_id)
    )
    if product is None:
        raise AppError("not_found", "Product not found.", 404)

    has_movements = db.scalar(
        select(func.count(InventoryMovement.id)).where(InventoryMovement.product_id == product.id)
    )
    if has_movements and has_movements > 0:
        raise AppError(
            "product_has_history",
            "Products with inventory history cannot be deleted. Deactivate it instead.",
            409,
        )

    storage = LocalStorageAdapter()
    image_keys = [img.object_key for img in product.images if img.object_key.startswith("uploads/")]
    db.delete(product)
    db.commit()
    for key in image_keys:
        storage.delete(key)
    return {"status": "deleted"}


@router.post("/products/{product_id}/images", response_model=ProductImageOut, status_code=201)
def attach_product_image(
    product_id: uuid.UUID,
    payload: ProductImageAttachRequest,
    response: Response,
    db: Session = Depends(get_db),
    _ctx: AdminContext = Depends(require_csrf),
) -> ProductImageOut:
    _no_store(response)
    product = db.scalar(
        select(Product).options(selectinload(Product.images)).where(Product.id == product_id)
    )
    if product is None:
        raise AppError("not_found", "Product not found.", 404)

    asset = db.scalar(
        select(UploadedAsset).where(UploadedAsset.object_key == payload.object_key)
    )
    if asset is None:
        raise AppError("not_found", "Uploaded asset not found.", 404)

    if db.scalar(select(ProductImage).where(ProductImage.object_key == payload.object_key)):
        raise AppError("asset_already_attached", "This image is already attached.", 409)

    make_primary = payload.is_primary or len(product.images) == 0
    if make_primary:
        for img in product.images:
            if img.is_primary:
                img.is_primary = False
        db.flush()

    image = ProductImage(
        product_id=product.id,
        object_key=asset.object_key,
        alt_text=payload.alt_text.strip(),
        sort_order=payload.sort_order,
        is_primary=make_primary,
        content_type=asset.content_type,
        byte_size=asset.byte_size,
        width=asset.width,
        height=asset.height,
    )
    db.add(image)
    db.commit()
    db.refresh(image)
    return serialize_image(image)


@router.put("/products/{product_id}/images/{image_id}", response_model=ProductImageOut)
def update_product_image(
    product_id: uuid.UUID,
    image_id: uuid.UUID,
    payload: ProductImageUpdateRequest,
    response: Response,
    db: Session = Depends(get_db),
    _ctx: AdminContext = Depends(require_csrf),
) -> ProductImageOut:
    _no_store(response)
    image = db.scalar(
        select(ProductImage).where(
            ProductImage.id == image_id,
            ProductImage.product_id == product_id,
        )
    )
    if image is None:
        raise AppError("not_found", "Product image not found.", 404)

    if payload.alt_text is not None:
        image.alt_text = payload.alt_text.strip()
    if payload.sort_order is not None:
        image.sort_order = payload.sort_order
    if payload.is_primary is True:
        siblings = db.scalars(
            select(ProductImage).where(
                ProductImage.product_id == product_id,
                ProductImage.id != image.id,
                ProductImage.is_primary.is_(True),
            )
        ).all()
        for sib in siblings:
            sib.is_primary = False
        db.flush()
        image.is_primary = True
    elif payload.is_primary is False:
        image.is_primary = False

    db.commit()
    db.refresh(image)
    return serialize_image(image)


@router.delete("/products/{product_id}/images/{image_id}")
def delete_product_image(
    product_id: uuid.UUID,
    image_id: uuid.UUID,
    response: Response,
    db: Session = Depends(get_db),
    _ctx: AdminContext = Depends(require_csrf),
) -> dict[str, str]:
    _no_store(response)
    image = db.scalar(
        select(ProductImage).where(
            ProductImage.id == image_id,
            ProductImage.product_id == product_id,
        )
    )
    if image is None:
        raise AppError("not_found", "Product image not found.", 404)
    was_primary = image.is_primary
    db.delete(image)
    db.flush()
    if was_primary:
        next_img = db.scalar(
            select(ProductImage)
            .where(ProductImage.product_id == product_id)
            .order_by(ProductImage.sort_order.asc())
        )
        if next_img is not None:
            next_img.is_primary = True
    db.commit()
    return {"status": "deleted"}


@router.get("/categories", response_model=list[CategorySummary])
def list_admin_categories(
    response: Response,
    db: Session = Depends(get_db),
    _ctx: AdminContext = Depends(get_current_admin),
) -> list[CategorySummary]:
    _no_store(response)
    counts = dict(
        db.execute(
            select(Product.category_id, func.count(Product.id))
            .where(Product.category_id.is_not(None))
            .group_by(Product.category_id)
        ).all()
    )
    categories = db.scalars(
        select(Category).order_by(Category.sort_order.asc(), Category.name.asc())
    ).all()
    return [serialize_category(cat, int(counts.get(cat.id, 0))) for cat in categories]


@router.post("/categories", response_model=CategorySummary, status_code=201)
def create_admin_category(
    payload: CategoryWriteRequest,
    response: Response,
    db: Session = Depends(get_db),
    _ctx: AdminContext = Depends(require_csrf),
) -> CategorySummary:
    _no_store(response)
    category = Category(
        name=payload.name.strip(),
        slug=slugify(payload.slug or payload.name),
        description=payload.description.strip() if payload.description else None,
        image_key=payload.image_key.strip() if payload.image_key else None,
        sort_order=payload.sort_order,
        is_active=payload.is_active,
    )
    db.add(category)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise AppError("category_conflict", "A category with that slug already exists.", 409)
    db.refresh(category)
    return serialize_category(category, 0)


@router.put("/categories/{category_id}", response_model=CategorySummary)
def update_admin_category(
    category_id: uuid.UUID,
    payload: CategoryWriteRequest,
    response: Response,
    db: Session = Depends(get_db),
    _ctx: AdminContext = Depends(require_csrf),
) -> CategorySummary:
    _no_store(response)
    category = db.get(Category, category_id)
    if category is None:
        raise AppError("not_found", "Category not found.", 404)
    category.name = payload.name.strip()
    if payload.slug:
        category.slug = slugify(payload.slug)
    category.description = payload.description.strip() if payload.description else None
    category.image_key = payload.image_key.strip() if payload.image_key else None
    category.sort_order = payload.sort_order
    category.is_active = payload.is_active
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise AppError("category_conflict", "A category with that slug already exists.", 409)
    db.refresh(category)
    count = int(
        db.scalar(select(func.count(Product.id)).where(Product.category_id == category.id)) or 0
    )
    return serialize_category(category, count)


@router.delete("/categories/{category_id}")
def delete_admin_category(
    category_id: uuid.UUID,
    response: Response,
    db: Session = Depends(get_db),
    _ctx: AdminContext = Depends(require_csrf),
) -> dict[str, str]:
    _no_store(response)
    category = db.get(Category, category_id)
    if category is None:
        raise AppError("not_found", "Category not found.", 404)
    in_use = int(
        db.scalar(select(func.count(Product.id)).where(Product.category_id == category.id)) or 0
    )
    if in_use > 0:
        raise AppError(
            "category_in_use",
            f"Cannot delete category while {in_use} product(s) still reference it.",
            409,
        )
    db.delete(category)
    db.commit()
    return {"status": "deleted"}


@router.get("/inventory", response_model=PaginatedResponse)
def list_admin_inventory(
    response: Response,
    q: str | None = Query(default=None, max_length=120),
    stock_status: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=24, ge=1, le=100),
    db: Session = Depends(get_db),
    _ctx: AdminContext = Depends(get_current_admin),
) -> PaginatedResponse:
    _no_store(response)
    filters = []
    if q and q.strip():
        like = f"%{q.strip()}%"
        filters.append(or_(Product.name.ilike(like), Product.sku.ilike(like)))
    stock_clause = _stock_filter_clause(stock_status)
    if stock_clause is not None:
        filters.append(stock_clause)

    total = int(db.scalar(select(func.count(Product.id)).where(*filters)) or 0)
    products = db.scalars(
        select(Product)
        .options(joinedload(Product.category), selectinload(Product.images))
        .where(*filters)
        .order_by(Product.stock_quantity.asc(), Product.name.asc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).unique().all()
    return PaginatedResponse(
        items=[serialize_admin_product(p).model_dump() for p in products],
        page=page,
        page_size=page_size,
        total=total,
    )


@router.get("/inventory/movements", response_model=PaginatedResponse)
def list_inventory_movements(
    response: Response,
    product_id: uuid.UUID | None = Query(default=None),
    date_from: datetime | None = Query(default=None),
    date_to: datetime | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=24, ge=1, le=100),
    db: Session = Depends(get_db),
    _ctx: AdminContext = Depends(get_current_admin),
) -> PaginatedResponse:
    _no_store(response)
    filters = []
    if product_id is not None:
        filters.append(InventoryMovement.product_id == product_id)
    if date_from is not None:
        filters.append(InventoryMovement.created_at >= date_from)
    if date_to is not None:
        filters.append(InventoryMovement.created_at <= date_to)

    total = int(db.scalar(select(func.count(InventoryMovement.id)).where(*filters)) or 0)
    movements = db.scalars(
        select(InventoryMovement)
        .options(joinedload(InventoryMovement.product), joinedload(InventoryMovement.admin_user))
        .where(*filters)
        .order_by(InventoryMovement.created_at.desc(), InventoryMovement.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()
    return PaginatedResponse(
        items=[serialize_movement(m).model_dump() for m in movements],
        page=page,
        page_size=page_size,
        total=total,
    )


@router.post("/inventory/adjustments", response_model=InventoryAdjustmentResponse)
def create_inventory_adjustment(
    payload: InventoryAdjustmentRequest,
    response: Response,
    db: Session = Depends(get_db),
    ctx: AdminContext = Depends(require_csrf),
) -> InventoryAdjustmentResponse:
    _no_store(response)
    product, movement, replayed = adjust_stock(
        db,
        product_id=payload.product_id,
        admin_user=ctx.user,
        change_amount=payload.change_amount,
        reason=payload.reason,
        request_key=payload.request_key,
    )
    loaded = db.scalar(
        select(InventoryMovement)
        .options(joinedload(InventoryMovement.product), joinedload(InventoryMovement.admin_user))
        .where(InventoryMovement.id == movement.id)
    )
    return InventoryAdjustmentResponse(
        movement=serialize_movement(loaded or movement),
        stock_quantity=product.stock_quantity,
        stock_status=compute_stock_status(product.stock_quantity, product.low_stock_threshold),
        idempotent_replay=replayed,
    )


@router.post("/uploads", response_model=UploadAssetOut, status_code=201)
async def upload_image(
    response: Response,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    ctx: AdminContext = Depends(require_csrf),
) -> UploadAssetOut:
    _no_store(response)
    data = await file.read()
    storage = LocalStorageAdapter()
    stored = storage.save_image(data)
    asset = UploadedAsset(
        object_key=stored.object_key,
        content_type=stored.content_type,
        byte_size=stored.byte_size,
        width=stored.width,
        height=stored.height,
        original_filename=(file.filename or "upload")[:255],
        uploaded_by_id=ctx.user.id,
    )
    db.add(asset)
    db.commit()
    db.refresh(asset)
    return UploadAssetOut(
        id=asset.id,
        object_key=asset.object_key,
        url=media_url_for(asset.object_key) or "",
        content_type=asset.content_type,
        byte_size=asset.byte_size,
        width=asset.width,
        height=asset.height,
    )


@router.delete("/uploads/{asset_id}")
def delete_upload(
    asset_id: uuid.UUID,
    response: Response,
    db: Session = Depends(get_db),
    _ctx: AdminContext = Depends(require_csrf),
) -> dict[str, str]:
    _no_store(response)
    asset = db.get(UploadedAsset, asset_id)
    if asset is None:
        raise AppError("not_found", "Upload not found.", 404)
    in_product = db.scalar(
        select(func.count(ProductImage.id)).where(ProductImage.object_key == asset.object_key)
    )
    in_category = db.scalar(
        select(func.count(Category.id)).where(Category.image_key == asset.object_key)
    )
    if (in_product or 0) > 0 or (in_category or 0) > 0:
        raise AppError(
            "asset_in_use",
            "Cannot delete an uploaded image that is still referenced by a product or category.",
            409,
        )
    storage = LocalStorageAdapter()
    storage.delete(asset.object_key)
    db.delete(asset)
    db.commit()
    return {"status": "deleted"}
