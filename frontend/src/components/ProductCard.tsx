import { motion } from 'framer-motion';
import { ShoppingBag } from 'lucide-react';
import { Link } from 'react-router-dom';
import { resolveMediaUrl } from '../lib/api';
import { formatPaiseToINR } from '../lib/money';
import type { PublicProductListItem } from '../lib/types';
import { useCartStore } from '../store/cartStore';

export interface ProductCardProps {
  product: PublicProductListItem;
}

export default function ProductCard({ product }: ProductCardProps) {
  const addItem = useCartStore((s) => s.addItem);
  const outOfStock = product.stock_quantity <= 0;
  const lowStock = !outOfStock && product.stock_status === 'low_stock';
  const imageSrc = resolveMediaUrl(product.primary_image?.url);
  const imageAlt = product.primary_image?.alt_text ?? product.name;

  return (
    <motion.article
      className="product-card"
      whileHover={{ y: -4 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="product-card-media">
        <Link to={`/products/${product.slug}`} className="product-card-media-link">
          <img
            className="product-card-image"
            src={imageSrc}
            alt={imageAlt}
            loading="lazy"
            width={400}
            height={500}
          />
        </Link>

        {outOfStock && <span className="product-corner-tag tag-out">Sold out</span>}
        {lowStock && (
          <span className="product-corner-tag tag-low">Only {product.stock_quantity} left</span>
        )}

        <motion.button
          className="product-quick-add"
          type="button"
          disabled={outOfStock}
          whileTap={{ scale: 0.96 }}
          onClick={() =>
            addItem({
              productId: product.id,
              quantity: 1,
              name: product.name,
              slug: product.slug,
              imageUrl: product.primary_image?.url ?? null,
              lastKnownPricePaise: product.price_paise,
            })
          }
          aria-label={outOfStock ? `${product.name} is sold out` : `Add ${product.name} to bag`}
        >
          <ShoppingBag size={13} strokeWidth={1.6} aria-hidden="true" />
          {outOfStock ? 'Sold out' : 'Add to bag'}
        </motion.button>
      </div>

      <div className="product-card-content">
        {product.category && (
          <span className="product-card-category">{product.category.name}</span>
        )}
        <h3 className="product-card-name">
          <Link to={`/products/${product.slug}`}>{product.name}</Link>
        </h3>
        <div className="price-group tabular-nums">
          <span className="product-card-price">
            {formatPaiseToINR(product.price_paise)}
          </span>
          {product.original_price_paise !== null &&
            product.original_price_paise > product.price_paise && (
              <span className="product-card-original">
                {formatPaiseToINR(product.original_price_paise)}
              </span>
            )}
        </div>
      </div>
    </motion.article>
  );
}
