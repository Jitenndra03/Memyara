from app.models import Category, InventoryMovement, Product, ProductImage
from app.schemas.api import (
    AdminProductOut,
    CategorySummary,
    InventoryMovementOut,
    ProductImageOut,
    PublicProductDetail,
    PublicProductListItem,
)
from app.services.inventory import compute_stock_status
from app.services.storage import media_url_for


def serialize_category(category: Category, product_count: int = 0) -> CategorySummary:
    return CategorySummary(
        id=category.id,
        name=category.name,
        slug=category.slug,
        description=category.description,
        image_key=category.image_key,
        image_url=media_url_for(category.image_key),
        sort_order=category.sort_order,
        is_active=category.is_active,
        product_count=product_count,
    )


def serialize_image(image: ProductImage) -> ProductImageOut:
    return ProductImageOut(
        id=image.id,
        object_key=image.object_key,
        url=media_url_for(image.object_key) or "",
        alt_text=image.alt_text,
        sort_order=image.sort_order,
        is_primary=image.is_primary,
        content_type=image.content_type,
        byte_size=image.byte_size,
        width=image.width,
        height=image.height,
    )


def pick_primary_image(product: Product) -> ProductImage | None:
    if not product.images:
        return None
    for img in product.images:
        if img.is_primary:
            return img
    return product.images[0]


def serialize_public_product_item(product: Product) -> PublicProductListItem:
    primary = pick_primary_image(product)
    return PublicProductListItem(
        id=product.id,
        name=product.name,
        slug=product.slug,
        description=product.description,
        price_paise=product.price_paise,
        original_price_paise=product.original_price_paise,
        stock_quantity=product.stock_quantity,
        low_stock_threshold=product.low_stock_threshold,
        stock_status=compute_stock_status(product.stock_quantity, product.low_stock_threshold),
        category=serialize_category(product.category) if product.category else None,
        primary_image=serialize_image(primary) if primary else None,
        created_at=product.created_at,
    )


def serialize_public_product_detail(
    product: Product, related: list[Product]
) -> PublicProductDetail:
    return PublicProductDetail(
        id=product.id,
        name=product.name,
        slug=product.slug,
        description=product.description,
        price_paise=product.price_paise,
        original_price_paise=product.original_price_paise,
        sku=product.sku,
        stock_quantity=product.stock_quantity,
        low_stock_threshold=product.low_stock_threshold,
        stock_status=compute_stock_status(product.stock_quantity, product.low_stock_threshold),
        seo_title=product.seo_title,
        seo_description=product.seo_description,
        category=serialize_category(product.category) if product.category else None,
        images=[serialize_image(img) for img in product.images],
        related_products=[serialize_public_product_item(item) for item in related],
        created_at=product.created_at,
        updated_at=product.updated_at,
    )


def serialize_admin_product(product: Product) -> AdminProductOut:
    primary = pick_primary_image(product)
    return AdminProductOut(
        id=product.id,
        name=product.name,
        slug=product.slug,
        description=product.description,
        price_paise=product.price_paise,
        original_price_paise=product.original_price_paise,
        sku=product.sku,
        category_id=product.category_id,
        category_name=product.category.name if product.category else None,
        is_active=product.is_active,
        stock_quantity=product.stock_quantity,
        low_stock_threshold=product.low_stock_threshold,
        stock_status=compute_stock_status(product.stock_quantity, product.low_stock_threshold),
        seo_title=product.seo_title,
        seo_description=product.seo_description,
        images=[serialize_image(img) for img in product.images],
        primary_image_url=media_url_for(primary.object_key) if primary else None,
        created_at=product.created_at,
        updated_at=product.updated_at,
    )


def serialize_movement(movement: InventoryMovement) -> InventoryMovementOut:
    return InventoryMovementOut(
        id=movement.id,
        product_id=movement.product_id,
        product_name=movement.product.name if movement.product else "",
        product_sku=movement.product.sku if movement.product else None,
        admin_user_id=movement.admin_user_id,
        admin_email=movement.admin_user.email if movement.admin_user else "",
        previous_quantity=movement.previous_quantity,
        change_amount=movement.change_amount,
        new_quantity=movement.new_quantity,
        reason=movement.reason,
        request_key=movement.request_key,
        created_at=movement.created_at,
    )
