import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  Check,
  Copy,
  ExternalLink,
  MessageCircle,
  Minus,
  Plus,
  ShoppingBag,
} from 'lucide-react';
import { Link, useOutletContext, useParams } from 'react-router-dom';
import ProductCard from '../components/ProductCard';
import StockBadge from '../components/StockBadge';
import { fetchPublicProduct, resolveMediaUrl, validateCart } from '../lib/api';
import { formatPaiseToINR } from '../lib/money';
import type { StorefrontConfig } from '../lib/types';
import { buildWhatsAppInquiryMessage, buildWhatsAppUrl } from '../lib/whatsapp';
import { useCartStore } from '../store/cartStore';

export default function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { store } = useOutletContext<{ store?: StorefrontConfig }>();
  const addItem = useCartStore((s) => s.addItem);

  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [checkingOut, setCheckingOut] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [fallback, setFallback] = useState<{ message: string; url: string | null } | null>(null);

  const { data: product, isLoading, isError } = useQuery({
    queryKey: ['product-detail', slug],
    queryFn: () => fetchPublicProduct(slug!),
    enabled: Boolean(slug),
  });

  useEffect(() => {
    setSelectedImageIdx(0);
    setQuantity(1);
    setFallback(null);
    setActionError(null);
  }, [slug]);

  useEffect(() => {
    if (!product) return;
    document.title = product.seo_title || `${product.name} — ${store?.store_name ?? 'Memyara'}`;
    const scriptId = 'product-jsonld';
    let script = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement('script');
      script.id = scriptId;
      script.type = 'application/ld+json';
      document.head.appendChild(script);
    }
    script.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.name,
      description: product.seo_description || product.description,
      sku: product.sku || undefined,
      image: product.images.map((img) => resolveMediaUrl(img.url)),
      offers: {
        '@type': 'Offer',
        priceCurrency: 'INR',
        price: (product.price_paise / 100).toFixed(2),
        availability:
          product.stock_quantity > 0
            ? 'https://schema.org/InStock'
            : 'https://schema.org/OutOfStock',
      },
    });
    return () => {
      script?.remove();
    };
  }, [product, store?.store_name]);

  if (isLoading) return <div className="page-container state-box">Loading product…</div>;
  if (isError || !product) {
    return (
      <div className="page-container state-box state-error">
        <p>This product could not be found or is currently unavailable.</p>
        <Link className="button-secondary btn-sm mt-4" to="/catalog">
          <ArrowLeft size={14} /> Back to catalogue
        </Link>
      </div>
    );
  }

  const outOfStock = product.stock_quantity <= 0;
  const activeImage = product.images[selectedImageIdx] ?? product.images[0];

  async function handleBuyNowWhatsApp() {
    if (!product) return;
    setCheckingOut(true);
    setActionError(null);
    setFallback(null);
    try {
      const result = await validateCart([
        {
          product_id: product.id,
          quantity,
          expected_price_paise: product.price_paise,
        },
      ]);
      if (!result.valid || result.has_changes) {
        const msg = result.items[0]?.message ?? 'Product availability or price has changed.';
        setActionError(msg);
        return;
      }
      const message = buildWhatsAppInquiryMessage({
        storeName: store?.store_name ?? 'Memyara',
        items: result.items,
        totalPaise: result.total_paise,
      });
      const url = buildWhatsAppUrl(store?.whatsapp_number ?? '', message);
      setFallback({ message, url });
      if (url) {
        window.open(url, '_blank', 'noopener,noreferrer');
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to verify availability.');
    } finally {
      setCheckingOut(false);
    }
  }

  return (
    <div className="page-container">
      <nav className="breadcrumbs" aria-label="Breadcrumb">
        <Link to="/catalog">Catalogue</Link>
        {product.category && (
          <>
            <span>/</span>
            <Link to={`/catalog?category=${encodeURIComponent(product.category.slug)}`}>
              {product.category.name}
            </Link>
          </>
        )}
        <span>/</span>
        <span>{product.name}</span>
      </nav>

      <div className="pdp-grid">
        <div className="pdp-gallery">
          <div className="pdp-main-image-wrap">
            <AnimatePresence mode="wait">
              <motion.img
                key={activeImage?.id ?? product.id}
                src={resolveMediaUrl(activeImage?.url)}
                alt={activeImage?.alt_text ?? product.name}
                className="pdp-main-image"
                initial={{ opacity: 0, scale: 1.02 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              />
            </AnimatePresence>
          </div>
          {product.images.length > 1 && (
            <div className="pdp-thumbs">
              {product.images.map((img, idx) => (
                <button
                  key={img.id}
                  type="button"
                  className={`pdp-thumb ${idx === selectedImageIdx ? 'active' : ''}`}
                  onClick={() => setSelectedImageIdx(idx)}
                  aria-label={`View image ${idx + 1}: ${img.alt_text}`}
                >
                  <img src={resolveMediaUrl(img.url)} alt="" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="pdp-info">
          {product.category && <p className="eyebrow">{product.category.name}</p>}
          <h1>{product.name}</h1>

          <div className="pdp-price-row tabular-nums">
            <span className="pdp-price">{formatPaiseToINR(product.price_paise)}</span>
            {product.original_price_paise !== null &&
              product.original_price_paise > product.price_paise && (
                <span className="product-card-original">
                  {formatPaiseToINR(product.original_price_paise)}
                </span>
              )}
          </div>

          <div className="pdp-stock-row">
            <StockBadge status={product.stock_status} quantity={product.stock_quantity} />
            {product.sku && <span className="pdp-sku">SKU: {product.sku}</span>}
          </div>

          <p className="pdp-description">{product.description}</p>

          {!outOfStock && (
            <div className="pdp-qty-block">
              <span className="filter-label">Quantity</span>
              <div className="qty-control">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  disabled={quantity <= 1}
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                >
                  <Minus size={14} />
                </button>
                <span className="tabular-nums">{quantity}</span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  disabled={quantity >= product.stock_quantity}
                  onClick={() => setQuantity((q) => Math.min(product.stock_quantity, q + 1))}
                >
                  <Plus size={14} />
                </button>
              </div>
              <span className="pdp-available-hint tabular-nums">
                {product.stock_quantity} available
              </span>
            </div>
          )}

          <div className="pdp-actions">
            <button
              type="button"
              className="button-primary"
              disabled={outOfStock}
              onClick={() =>
                addItem({
                  productId: product.id,
                  quantity,
                  name: product.name,
                  slug: product.slug,
                  imageUrl: activeImage?.url ?? null,
                  lastKnownPricePaise: product.price_paise,
                })
              }
            >
              <ShoppingBag size={16} />
              {outOfStock ? 'Out of stock' : 'Add to cart'}
            </button>
            <button
              type="button"
              className="button-secondary"
              disabled={outOfStock || checkingOut}
              onClick={handleBuyNowWhatsApp}
            >
              <MessageCircle size={16} />
              {checkingOut ? 'Checking…' : 'Buy now on WhatsApp'}
            </button>
          </div>

          <p className="pdp-note">
            WhatsApp handoff prepares an inquiry with current server prices. Opening WhatsApp does
            not confirm an order or deduct inventory.
          </p>

          {actionError && (
            <div className="inline-alert inline-alert-error mt-4" role="alert">
              {actionError}
            </div>
          )}

          {fallback && (
            <div className="whatsapp-fallback mt-4">
              <p className="fallback-title">
                {fallback.url
                  ? 'WhatsApp inquiry prepared — copy or reopen below if needed.'
                  : 'WhatsApp number not configured. Copy the message below.'}
              </p>
              <pre className="fallback-message">{fallback.message}</pre>
              <div className="fallback-actions">
                <button
                  type="button"
                  className="button-secondary btn-sm"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(fallback.message);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 2000);
                    } catch {
                      setCopied(false);
                    }
                  }}
                >
                  {copied ? <Check size={14} /> : <Copy size={14} />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
                {fallback.url && (
                  <a
                    className="button-primary btn-sm"
                    href={fallback.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Open WhatsApp <ExternalLink size={14} />
                  </a>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {product.related_products.length > 0 && (
        <section className="related-section" aria-labelledby="related-title">
          <h2 id="related-title">You may also like</h2>
          <div className="products-grid">
            {product.related_products.map((rel) => (
              <ProductCard key={rel.id} product={rel} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
