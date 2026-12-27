"""Idempotent demo/dummy seed data for local development."""

import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import hash_password, normalize_email
from app.models import AdminUser, Category, InventoryMovement, Product, ProductImage

DEMO_ADMIN_EMAIL = "admin@memyara.local"
DEMO_ADMIN_PASSWORD = "Admin@12345"

CATEGORIES_DATA = [
    {
        "name": "Ceramics",
        "slug": "ceramics",
        "description": "Wheel-thrown stoneware and earthy glazes shaped for quiet daily rituals.",
        "image_key": "/assets/categories/ceramics.png",
        "sort_order": 1,
    },
    {
        "name": "Textiles",
        "slug": "textiles",
        "description": "Unbleached linen and handloom cotton pieces woven to soften over years.",
        "image_key": "/assets/categories/textiles.png",
        "sort_order": 2,
    },
    {
        "name": "Tableware",
        "slug": "tableware",
        "description": "Tactile serving vessels, brass accents, and natural wood boards for shared meals.",
        "image_key": "/assets/categories/tableware.png",
        "sort_order": 3,
    },
    {
        "name": "Home Fragrance",
        "slug": "home-fragrance",
        "description": "Botanical soy candles and ceramic incense holders inspired by warm earth notes.",
        "image_key": "/assets/categories/fragrance.png",
        "sort_order": 4,
    },
]

PRODUCTS_DATA = [
    {
        "name": "Stoneware Pour-Over Carafe",
        "slug": "stoneware-pour-over-carafe",
        "sku": "MYR-CER-001",
        "category_slug": "ceramics",
        "price_paise": 285000,
        "original_price_paise": 320000,
        "stock_quantity": 14,
        "low_stock_threshold": 5,
        "is_active": True,
        "description": (
            "Hand-thrown stoneware carafe finished in a speckled oat matte glaze. "
            "Holds 600 ml and pours cleanly without dripping. Suitable for slow morning coffee or herbal infusions. "
            "Demo placeholder item — replace before production launch."
        ),
        "images": [
            ("/assets/products/carafe-1.png", "Speckled oat stoneware pour-over carafe"),
        ],
    },
    {
        "name": "Fluted Clay Mug Pair",
        "slug": "fluted-clay-mug-pair",
        "sku": "MYR-CER-002",
        "category_slug": "ceramics",
        "price_paise": 165000,
        "original_price_paise": None,
        "stock_quantity": 3,
        "low_stock_threshold": 5,
        "is_active": True,
        "description": (
            "Set of two subtly fluted clay mugs (240 ml each) crafted with an unglazed raw foot. "
            "Balanced weight in the hand with soft moss-green glaze inside. "
            "Demo placeholder item — replace before production launch."
        ),
        "images": [
            ("/assets/products/mugs-1.png", "Pair of fluted clay mugs with moss glaze"),
        ],
    },
    {
        "name": "Moss Glaze Bud Vase",
        "slug": "moss-glaze-bud-vase",
        "sku": "MYR-CER-003",
        "category_slug": "ceramics",
        "price_paise": 125000,
        "original_price_paise": 145000,
        "stock_quantity": 9,
        "low_stock_threshold": 4,
        "is_active": True,
        "description": (
            "Compact silhouette sized for a single branch or dried stems. "
            "Reactive olive-moss glaze gives each vessel a subtle natural variation. "
            "Demo placeholder item — replace before production launch."
        ),
        "images": [
            ("/assets/products/vase-1.png", "Small olive-moss glazed stoneware bud vase"),
        ],
    },
    {
        "name": "Raw Linen Table Runner",
        "slug": "raw-linen-table-runner",
        "sku": "MYR-TEX-001",
        "category_slug": "textiles",
        "price_paise": 215000,
        "original_price_paise": None,
        "stock_quantity": 18,
        "low_stock_threshold": 5,
        "is_active": True,
        "description": (
            "Generously cut 220 × 40 cm runner in washed natural flax linen with mitred corners. "
            "Pre-softened for an effortless drape across dining tables. "
            "Demo placeholder item — replace before production launch."
        ),
        "images": [
            ("/assets/products/runner-1.png", "Folded raw flax linen table runner"),
        ],
    },
    {
        "name": "Woven Cotton Throw Blanket",
        "slug": "woven-cotton-throw-blanket",
        "sku": "MYR-TEX-002",
        "category_slug": "textiles",
        "price_paise": 345000,
        "original_price_paise": 395000,
        "stock_quantity": 4,
        "low_stock_threshold": 5,
        "is_active": True,
        "description": (
            "Breathable waffle-weave throw in warm sand and taupe cotton yarn. "
            "Hand-knotted fringe along the shorter edges; 140 × 190 cm. "
            "Demo placeholder item — replace before production launch."
        ),
        "images": [
            ("/assets/products/throw-1.png", "Warm sand waffle-weave cotton throw blanket"),
        ],
    },
    {
        "name": "Handloom Linen Napkin Set",
        "slug": "handloom-linen-napkin-set",
        "sku": "MYR-TEX-003",
        "category_slug": "textiles",
        "price_paise": 149000,
        "original_price_paise": None,
        "stock_quantity": 0,
        "low_stock_threshold": 5,
        "is_active": True,
        "description": (
            "Set of four everyday linen napkins (45 × 45 cm) in muted sage. "
            "Currently awaiting the next loom batch. "
            "Demo placeholder item — replace before production launch."
        ),
        "images": [
            ("/assets/products/napkins-1.png", "Stack of four muted sage linen napkins"),
        ],
    },
    {
        "name": "Carved Teak Serving Board",
        "slug": "carved-teak-serving-board",
        "sku": "MYR-TAB-001",
        "category_slug": "tableware",
        "price_paise": 265000,
        "original_price_paise": 295000,
        "stock_quantity": 11,
        "low_stock_threshold": 3,
        "is_active": True,
        "description": (
            "Solid reclaimed teak platter conditioned with food-safe beeswax. "
            "Ideal for bread, fruit, or cheese service. Hand wash and oil periodically. "
            "Demo placeholder item — replace before production launch."
        ),
        "images": [
            ("/assets/products/board-1.png", "Oval carved teak serving board"),
        ],
    },
    {
        "name": "Brushed Brass Salad Servers",
        "slug": "brushed-brass-salad-servers",
        "sku": "MYR-TAB-002",
        "category_slug": "tableware",
        "price_paise": 189000,
        "original_price_paise": None,
        "stock_quantity": 7,
        "low_stock_threshold": 3,
        "is_active": True,
        "description": (
            "Sand-cast brass spoon and fork finished with a soft satin sheen that patinates naturally. "
            "Presented in a reusable cotton drawstring pouch. "
            "Demo placeholder item — replace before production launch."
        ),
        "images": [
            ("/assets/products/servers-1.png", "Pair of brushed brass salad servers"),
        ],
    },
    {
        "name": "Cedar & Vetiver Soy Candle",
        "slug": "cedar-vetiver-soy-candle",
        "sku": "MYR-FRA-001",
        "category_slug": "home-fragrance",
        "price_paise": 135000,
        "original_price_paise": None,
        "stock_quantity": 22,
        "low_stock_threshold": 6,
        "is_active": True,
        "description": (
            "Hand-poured soy wax candle (220 g) with notes of dry cedarwood, rain-dampened vetiver, and bergamot peel. "
            "Approximately 45 hours burn time in a reusable stoneware vessel. "
            "Demo placeholder item — replace before production launch."
        ),
        "images": [
            ("/assets/products/candle-1.png", "Stoneware soy candle with cedar and vetiver scent"),
        ],
    },
    {
        "name": "Ash Ceramic Incense Holder",
        "slug": "ash-ceramic-incense-holder",
        "sku": "MYR-FRA-002",
        "category_slug": "home-fragrance",
        "price_paise": 95000,
        "original_price_paise": 115000,
        "stock_quantity": 16,
        "low_stock_threshold": 5,
        "is_active": True,
        "description": (
            "Minimal shallow ash dish with a weighted brass aperture for standard stick incense. "
            "Easy to wipe clean after every burn. "
            "Demo placeholder item — replace before production launch."
        ),
        "images": [
            ("/assets/products/incense-1.png", "Shallow ash ceramic incense dish with brass insert"),
        ],
    },
    {
        "name": "Unpublished Draft Bowl",
        "slug": "unpublished-draft-bowl",
        "sku": "MYR-CER-DRAFT",
        "category_slug": "ceramics",
        "price_paise": 175000,
        "original_price_paise": None,
        "stock_quantity": 5,
        "low_stock_threshold": 3,
        "is_active": False,
        "description": (
            "Draft product kept inactive to demonstrate admin visibility vs. public storefront filtering."
        ),
        "images": [
            ("/assets/products/draft-bowl.png", "Draft stoneware vessel placeholder"),
        ],
    },
]


def seed_demo_data(db: Session) -> dict[str, int]:
    """Seed an admin account, sample categories, products, images, and inventory movements."""
    email = normalize_email(DEMO_ADMIN_EMAIL)
    admin = db.scalar(select(AdminUser).where(AdminUser.email == email))
    if admin is None:
        admin = AdminUser(
            email=email,
            password_hash=hash_password(DEMO_ADMIN_PASSWORD),
            is_active=True,
        )
        db.add(admin)
        db.flush()

    category_map: dict[str, Category] = {}
    created_categories = 0
    for item in CATEGORIES_DATA:
        cat = db.scalar(select(Category).where(Category.slug == item["slug"]))
        if cat is None:
            cat = Category(
                name=item["name"],
                slug=item["slug"],
                description=item["description"],
                image_key=item["image_key"],
                sort_order=item["sort_order"],
                is_active=True,
            )
            db.add(cat)
            db.flush()
            created_categories += 1
        category_map[item["slug"]] = cat

    created_products = 0
    for item in PRODUCTS_DATA:
        existing = db.scalar(select(Product).where(Product.slug == item["slug"]))
        if existing is not None:
            continue
        category = category_map.get(item["category_slug"])
        product = Product(
            name=item["name"],
            slug=item["slug"],
            sku=item["sku"],
            category_id=category.id if category else None,
            price_paise=item["price_paise"],
            original_price_paise=item["original_price_paise"],
            stock_quantity=item["stock_quantity"],
            low_stock_threshold=item["low_stock_threshold"],
            is_active=item["is_active"],
            description=item["description"],
            seo_title=f"{item['name']} | Memyara",
            seo_description=item["description"][:160],
        )
        db.add(product)
        db.flush()

        for idx, (img_path, alt_text) in enumerate(item["images"]):
            db.add(
                ProductImage(
                    product_id=product.id,
                    object_key=img_path,
                    alt_text=alt_text,
                    sort_order=idx,
                    is_primary=(idx == 0),
                    content_type="image/png",
                    byte_size=1024,
                    width=800,
                    height=1000,
                )
            )

        if item["stock_quantity"] > 0:
            db.add(
                InventoryMovement(
                    product_id=product.id,
                    admin_user_id=admin.id,
                    previous_quantity=0,
                    change_amount=item["stock_quantity"],
                    new_quantity=item["stock_quantity"],
                    reason="initial_stock (demo seed)",
                    request_key=uuid.uuid5(uuid.NAMESPACE_DNS, f"seed-{item['slug']}-initial"),
                )
            )
        else:
            # Show realistic sold-out history: stocked 6, then deducted 6
            db.add(
                InventoryMovement(
                    product_id=product.id,
                    admin_user_id=admin.id,
                    previous_quantity=0,
                    change_amount=6,
                    new_quantity=6,
                    reason="initial_stock (demo seed)",
                    request_key=uuid.uuid5(uuid.NAMESPACE_DNS, f"seed-{item['slug']}-initial"),
                )
            )
            db.add(
                InventoryMovement(
                    product_id=product.id,
                    admin_user_id=admin.id,
                    previous_quantity=6,
                    change_amount=-6,
                    new_quantity=0,
                    reason="Manual deduction after confirmed WhatsApp batch inquiry (demo seed)",
                    request_key=uuid.uuid5(uuid.NAMESPACE_DNS, f"seed-{item['slug']}-deduct"),
                )
            )

        created_products += 1

    db.commit()
    return {
        "categories_created": created_categories,
        "products_created": created_products,
    }
