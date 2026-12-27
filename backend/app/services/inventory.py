import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.models import AdminUser, InventoryMovement, Product


def compute_stock_status(stock_quantity: int, low_stock_threshold: int) -> str:
    if stock_quantity <= 0:
        return "out_of_stock"
    if stock_quantity <= low_stock_threshold:
        return "low_stock"
    return "in_stock"


def adjust_stock(
    db: Session,
    *,
    product_id: uuid.UUID,
    admin_user: AdminUser,
    change_amount: int,
    reason: str,
    request_key: uuid.UUID,
) -> tuple[Product, InventoryMovement, bool]:
    """Atomically adjust stock with row lock, nonnegative check, and idempotency key."""
    if change_amount == 0:
        raise AppError("invalid_adjustment", "Adjustment delta must be non-zero.", 422)

    cleaned_reason = reason.strip()
    if not cleaned_reason:
        raise AppError("invalid_adjustment", "An adjustment reason is required.", 422)

    existing = db.scalar(
        select(InventoryMovement).where(InventoryMovement.request_key == request_key)
    )
    if existing is not None:
        if existing.product_id != product_id or existing.change_amount != change_amount:
            raise AppError(
                "idempotency_conflict",
                "This request_key was already used with different adjustment details.",
                409,
            )
        product = db.get(Product, existing.product_id)
        if product is None:
            raise AppError("not_found", "Product not found.", 404)
        return product, existing, True

    product = db.scalar(
        select(Product).where(Product.id == product_id).with_for_update()
    )
    if product is None:
        raise AppError("not_found", "Product not found.", 404)

    previous_quantity = product.stock_quantity
    new_quantity = previous_quantity + change_amount
    if new_quantity < 0:
        raise AppError(
            "insufficient_stock",
            f"Cannot deduct {abs(change_amount)} unit(s): only {previous_quantity} available.",
            409,
        )

    product.stock_quantity = new_quantity
    movement = InventoryMovement(
        product_id=product.id,
        admin_user_id=admin_user.id,
        previous_quantity=previous_quantity,
        change_amount=change_amount,
        new_quantity=new_quantity,
        reason=cleaned_reason,
        request_key=request_key,
    )
    db.add(movement)
    db.commit()
    db.refresh(product)
    db.refresh(movement)
    return product, movement, False
