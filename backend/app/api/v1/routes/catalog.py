from fastapi import APIRouter, Depends, Query, Response
from fastapi.responses import FileResponse
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, joinedload, selectinload

from app.core.config import get_settings
from app.core.errors import AppError
from app.db.session import get_db
from app.models import Category, Product
from app.schemas.api import (
    CartValidateItemResponse,
    CartValidateRequest,
    CartValidateResponse,
    CategorySummary,
    PaginatedResponse,
    PublicProductDetail,
    SortOption,
)
from app.services.serializers import (
    pick_primary_image,
    serialize_category,
    serialize_public_product_detail,
    serialize_public_product_item,
)
from app.services.storage import LocalStorageAdapter, media_url_for

router = APIRouter()


@router.get("/categories", response_model=list[CategorySummary])
def list_public_categories(
    response: Response,
    db: Session = Depends(get_db),
) -> list[CategorySummary]:
    response.headers["Cache-Control"] = "public, max-age=60"
    counts = dict(
        db.execute(
            select(Product.category_id, func.count(Product.id))
            .where(Product.is_active.is_(True), Product.category_id.is_not(None))
            .group_by(Product.category_id)
        ).all()
    )
    categories = db.scalars(
        select(Category)
        .where(Category.is_active.is_(True))
        .order_by(Category.sort_order.asc(), Category.name.asc())
    ).all()
    return [serialize_category(cat, int(counts.get(cat.id, 0))) for cat in categories]


@router.get("/products", response_model=PaginatedResponse)
def list_public_products(
    response: Response,
    q: str | None = Query(default=None, max_length=120),
    category: str | None = Query(default=None, max_length=140),
    min_price_paise: int | None = Query(default=None, ge=0),
    max_price_paise: int | None = Query(default=None, ge=0),
    in_stock: bool | None = Query(default=None),
    sort: SortOption = Query(default="newest"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=24, ge=1, le=100),
    db: Session = Depends(get_db),
) -> PaginatedResponse:
    response.headers["Cache-Control"] = "public, max-age=30"
    filters = [Product.is_active.is_(True)]

    if q and q.strip():
        like = f"%{q.strip()}%"
        filters.append(or_(Product.name.ilike(like), Product.description.ilike(like)))

    if category and category.strip():
        cat = db.scalar(
            select(Category).where(
                Category.slug == category.strip(),
                Category.is_active.is_(True),
            )
        )
        if cat is None:
            return PaginatedResponse(items=[], page=page, page_size=page_size, total=0)
        filters.append(Product.category_id == cat.id)

    if min_price_paise is not None:
        filters.append(Product.price_paise >= min_price_paise)
    if max_price_paise is not None:
        filters.append(Product.price_paise <= max_price_paise)
    if in_stock is True:
        filters.append(Product.stock_quantity > 0)

    total = int(db.scalar(select(func.count(Product.id)).where(*filters)) or 0)

    order_clauses = {
        "newest": (Product.created_at.desc(), Product.id.desc()),
        "price_asc": (Product.price_paise.asc(), Product.id.asc()),
        "price_desc": (Product.price_paise.desc(), Product.id.desc()),
    }[sort]

    stmt = (
        select(Product)
        .options(joinedload(Product.category), selectinload(Product.images))
        .where(*filters)
        .order_by(*order_clauses)
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    products = db.scalars(stmt).unique().all()
    return PaginatedResponse(
        items=[serialize_public_product_item(p).model_dump() for p in products],
        page=page,
        page_size=page_size,
        total=total,
    )


@router.get("/products/{slug}", response_model=PublicProductDetail)
def get_public_product(
    slug: str,
    response: Response,
    db: Session = Depends(get_db),
) -> PublicProductDetail:
    response.headers["Cache-Control"] = "public, max-age=30"
    product = db.scalar(
        select(Product)
        .options(joinedload(Product.category), selectinload(Product.images))
        .where(Product.slug == slug, Product.is_active.is_(True))
    )
    if product is None:
        raise AppError("not_found", "Product not found.", 404)

    related_filters = [Product.is_active.is_(True), Product.id != product.id]
    if product.category_id:
        related_filters.append(Product.category_id == product.category_id)
    related = db.scalars(
        select(Product)
        .options(joinedload(Product.category), selectinload(Product.images))
        .where(*related_filters)
        .order_by(Product.created_at.desc())
        .limit(4)
    ).unique().all()

    return serialize_public_product_detail(product, list(related))


@router.post("/cart/validate", response_model=CartValidateResponse)
def validate_cart(
    payload: CartValidateRequest,
    response: Response,
    db: Session = Depends(get_db),
) -> CartValidateResponse:
    response.headers["Cache-Control"] = "no-store"
    ids = [item.product_id for item in payload.items]
    products = db.scalars(
        select(Product)
        .options(selectinload(Product.images))
        .where(Product.id.in_(ids))
    ).unique().all()
    product_map = {p.id: p for p in products}

    validated_items: list[CartValidateItemResponse] = []
    total_paise = 0
    total_quantity = 0
    has_changes = False
    all_valid = True

    for item in payload.items:
        product = product_map.get(item.product_id)
        if product is None or not product.is_active:
            all_valid = False
            has_changes = True
            validated_items.append(
                CartValidateItemResponse(
                    product_id=item.product_id,
                    requested_quantity=item.quantity,
                    available_quantity=0,
                    unit_price_paise=None,
                    expected_price_paise=item.expected_price_paise,
                    line_total_paise=0,
                    status="unavailable",
                    message="This item is no longer available.",
                )
            )
            continue

        primary = pick_primary_image(product)
        image_url = media_url_for(primary.object_key) if primary else None

        if product.stock_quantity <= 0:
            all_valid = False
            has_changes = True
            validated_items.append(
                CartValidateItemResponse(
                    product_id=product.id,
                    slug=product.slug,
                    name=product.name,
                    requested_quantity=item.quantity,
                    available_quantity=0,
                    unit_price_paise=product.price_paise,
                    expected_price_paise=item.expected_price_paise,
                    line_total_paise=0,
                    status="out_of_stock",
                    message="Currently out of stock.",
                    image_url=image_url,
                )
            )
            continue

        if item.quantity > product.stock_quantity:
            all_valid = False
            has_changes = True
            line_total = product.price_paise * product.stock_quantity
            total_paise += line_total
            total_quantity += product.stock_quantity
            validated_items.append(
                CartValidateItemResponse(
                    product_id=product.id,
                    slug=product.slug,
                    name=product.name,
                    requested_quantity=item.quantity,
                    available_quantity=product.stock_quantity,
                    unit_price_paise=product.price_paise,
                    expected_price_paise=item.expected_price_paise,
                    line_total_paise=line_total,
                    status="stock_changed",
                    message=f"Only {product.stock_quantity} unit(s) currently available.",
                    image_url=image_url,
                )
            )
            continue

        line_total = product.price_paise * item.quantity
        total_paise += line_total
        total_quantity += item.quantity

        if item.expected_price_paise is not None and item.expected_price_paise != product.price_paise:
            has_changes = True
            validated_items.append(
                CartValidateItemResponse(
                    product_id=product.id,
                    slug=product.slug,
                    name=product.name,
                    requested_quantity=item.quantity,
                    available_quantity=product.stock_quantity,
                    unit_price_paise=product.price_paise,
                    expected_price_paise=item.expected_price_paise,
                    line_total_paise=line_total,
                    status="price_changed",
                    message="Price has been updated to the current catalogue rate.",
                    image_url=image_url,
                )
            )
            continue

        validated_items.append(
            CartValidateItemResponse(
                product_id=product.id,
                slug=product.slug,
                name=product.name,
                requested_quantity=item.quantity,
                available_quantity=product.stock_quantity,
                unit_price_paise=product.price_paise,
                expected_price_paise=item.expected_price_paise,
                line_total_paise=line_total,
                status="available",
                image_url=image_url,
            )
        )

    return CartValidateResponse(
        valid=all_valid,
        has_changes=has_changes,
        items=validated_items,
        total_paise=total_paise,
        total_quantity=total_quantity,
    )


@router.get("/media/{object_key:path}")
def serve_media(object_key: str) -> FileResponse:
    storage = LocalStorageAdapter()
    file_path = storage.resolve_path(object_key)
    return FileResponse(
        file_path,
        headers={
            "Cache-Control": "public, max-age=86400",
            "X-Content-Type-Options": "nosniff",
        },
    )


@router.get("/seo/sitemap.xml")
def sitemap_xml(db: Session = Depends(get_db)) -> Response:
    settings = get_settings()
    base = settings.public_base_url.rstrip("/")
    slugs = db.scalars(
        select(Product.slug).where(Product.is_active.is_(True)).order_by(Product.updated_at.desc())
    ).all()
    urls = [f"{base}/", f"{base}/catalog"] + [f"{base}/products/{slug}" for slug in slugs]
    body = "".join(f"<url><loc>{u}</loc></url>" for u in urls)
    xml = (
        '<?xml version="1.0" encoding="UTF-8"?>'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
        f"{body}</urlset>"
    )
    return Response(content=xml, media_type="application/xml")
