import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  Check,
  Copy,
  ExternalLink,
  MessageCircle,
  Minus,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { resolveMediaUrl, validateCart } from '../lib/api';
import { formatPaiseToINR } from '../lib/money';
import type { CartValidateResponse, StorefrontConfig } from '../lib/types';
import { buildWhatsAppInquiryMessage, buildWhatsAppUrl } from '../lib/whatsapp';
import { useCartStore } from '../store/cartStore';
import { EDITORIAL_EASE } from './MotionPrimitives';

export default function CartDrawer({ store }: { store?: StorefrontConfig }) {
  const { items, isOpen, setOpen, setQuantity, removeItem, syncFromValidation, clear } =
    useCartStore();
  const [validating, setValidating] = useState(false);
  const [validation, setValidation] = useState<CartValidateResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [copied, setCopied] = useState(false);
  const [whatsappFallback, setWhatsappFallback] = useState<{
    message: string;
    url: string | null;
  } | null>(null);

  const storeName = store?.store_name ?? 'Memyara';
  const whatsappNumber = store?.whatsapp_number ?? '';

  useEffect(() => {
    if (!isOpen) {
      setWhatsappFallback(null);
      setError(null);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, setOpen]);

  useEffect(() => {
    setValidation(null);
    setWhatsappFallback(null);
  }, [items]);

  const estimatedTotal = items.reduce(
    (sum, item) => sum + (item.lastKnownPricePaise ?? 0) * item.quantity,
    0,
  );

  async function runValidation(): Promise<CartValidateResponse | null> {
    if (items.length === 0) return null;
    setValidating(true);
    setError(null);
    setWhatsappFallback(null);
    try {
      const result = await validateCart(
        items.map((item) => ({
          product_id: item.productId,
          quantity: item.quantity,
          expected_price_paise: item.lastKnownPricePaise,
        })),
      );
      setValidation(result);
      return result;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to validate cart right now.');
      return null;
    } finally {
      setValidating(false);
    }
  }

  async function handleWhatsAppHandoff() {
    const result = await runValidation();
    if (!result) return;
    if (result.has_changes || !result.valid) return;
    const message = buildWhatsAppInquiryMessage({
      storeName,
      items: result.items,
      totalPaise: result.total_paise,
      note,
    });
    const url = buildWhatsAppUrl(whatsappNumber, message);
    setWhatsappFallback({ message, url });
    if (url) {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  }

  async function handleCopy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  const displayTotal = validation ? validation.total_paise : estimatedTotal;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="drawer-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cart-drawer-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <motion.aside
            className="cart-drawer"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.36, ease: EDITORIAL_EASE }}
          >
            <div className="cart-drawer-header">
              <div>
                <h2 id="cart-drawer-title">Your selection</h2>
                <p className="cart-subtitle">
                  Prices and stock are rechecked on the server before WhatsApp handoff.
                </p>
              </div>
              <button
                type="button"
                className="icon-button"
                aria-label="Close bag"
                onClick={() => setOpen(false)}
              >
                <X size={20} strokeWidth={1.5} />
              </button>
            </div>

            <div className="cart-drawer-body">
              {items.length === 0 ? (
                <div className="cart-empty">
                  <p>Your bag is empty.</p>
                  <Link className="button-secondary" to="/catalog" onClick={() => setOpen(false)}>
                    Browse catalogue
                  </Link>
                </div>
              ) : (
                <>
                  <ul className="cart-items">
                    <AnimatePresence initial={false}>
                      {items.map((item) => {
                        const checked = validation?.items.find((v) => v.product_id === item.productId);
                        return (
                          <motion.li
                            key={item.productId}
                            className="cart-item"
                            layout
                            initial={{ opacity: 0, y: 12 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, x: 40, transition: { duration: 0.2 } }}
                          >
                            <img
                              src={resolveMediaUrl(checked?.image_url ?? item.imageUrl)}
                              alt={checked?.name ?? item.name ?? 'Product'}
                              className="cart-item-image"
                            />
                            <div className="cart-item-info">
                              <div className="cart-item-top">
                                <Link
                                  to={`/products/${checked?.slug ?? item.slug ?? ''}`}
                                  onClick={() => setOpen(false)}
                                  className="cart-item-name"
                                >
                                  {checked?.name ?? item.name ?? 'Selected item'}
                                </Link>
                                <button
                                  type="button"
                                  className="icon-button"
                                  aria-label={`Remove ${item.name ?? 'item'}`}
                                  onClick={() => removeItem(item.productId)}
                                >
                                  <Trash2 size={15} />
                                </button>
                              </div>

                              <p className="cart-item-price tabular-nums">
                                {checked?.unit_price_paise != null
                                  ? formatPaiseToINR(checked.unit_price_paise)
                                  : item.lastKnownPricePaise !== undefined
                                    ? formatPaiseToINR(item.lastKnownPricePaise)
                                    : 'Price checked at handoff'}
                              </p>

                              {checked && checked.status !== 'available' && (
                                <p className="cart-item-warning" role="status">
                                  <AlertTriangle size={13} aria-hidden="true" /> {checked.message}
                                </p>
                              )}

                              <div className="cart-qty-row">
                                <div className="qty-control" aria-label="Quantity">
                                  <button
                                    type="button"
                                    aria-label="Decrease quantity"
                                    onClick={() => setQuantity(item.productId, item.quantity - 1)}
                                  >
                                    <Minus size={13} />
                                  </button>
                                  <span className="tabular-nums">{item.quantity}</span>
                                  <button
                                    type="button"
                                    aria-label="Increase quantity"
                                    onClick={() => setQuantity(item.productId, item.quantity + 1)}
                                  >
                                    <Plus size={13} />
                                  </button>
                                </div>
                                {checked && checked.unit_price_paise != null && (
                                  <span className="cart-line-total tabular-nums">
                                    {formatPaiseToINR(checked.line_total_paise)}
                                  </span>
                                )}
                              </div>
                            </div>
                          </motion.li>
                        );
                      })}
                    </AnimatePresence>
                  </ul>

                  <div className="cart-note-field">
                    <label htmlFor="inquiry-note">Optional inquiry note</label>
                    <textarea
                      id="inquiry-note"
                      rows={2}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Delivery city, gift note, or question for the seller"
                    />
                  </div>

                  {error && (
                    <div className="inline-alert inline-alert-error" role="alert">
                      {error}
                    </div>
                  )}

                  {validation && (validation.has_changes || !validation.valid) && (
                    <div className="inline-alert inline-alert-warn" role="status">
                      <p>
                        <strong>Catalogue changed:</strong> Please review updated availability or
                        prices above before sending your inquiry.
                      </p>
                      <button
                        type="button"
                        className="button-secondary btn-sm"
                        onClick={() => {
                          syncFromValidation(validation.items);
                          setValidation(null);
                        }}
                      >
                        <RefreshCw size={13} /> Apply server updates &amp; reconfirm
                      </button>
                    </div>
                  )}

                  {whatsappFallback && (
                    <motion.div
                      className="whatsapp-fallback"
                      role="region"
                      aria-label="WhatsApp inquiry message"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                    >
                      <p className="fallback-title">
                        {whatsappFallback.url
                          ? 'WhatsApp inquiry ready — opening does not confirm an order or reserve stock.'
                          : 'WhatsApp number is not configured yet. Copy your inquiry message below.'}
                      </p>
                      <pre className="fallback-message">{whatsappFallback.message}</pre>
                      <div className="fallback-actions">
                        <button
                          type="button"
                          className="button-secondary btn-sm"
                          onClick={() => handleCopy(whatsappFallback.message)}
                        >
                          {copied ? <Check size={14} /> : <Copy size={14} />}
                          {copied ? 'Copied' : 'Copy message'}
                        </button>
                        {whatsappFallback.url && (
                          <a
                            className="button-primary btn-sm"
                            href={whatsappFallback.url}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            Open WhatsApp <ExternalLink size={14} />
                          </a>
                        )}
                      </div>
                    </motion.div>
                  )}
                </>
              )}
            </div>

            {items.length > 0 && (
              <div className="cart-drawer-footer">
                <div className="cart-total-row">
                  <span>Estimated total</span>
                  <strong className="tabular-nums">{formatPaiseToINR(displayTotal)}</strong>
                </div>
                <p className="cart-disclaimer">
                  Opening WhatsApp sends an availability inquiry only. No payment is processed and no
                  stock is reserved automatically.
                </p>
                <div className="cart-footer-actions">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.98 }}
                    className="button-primary w-full justify-center"
                    disabled={validating}
                    onClick={handleWhatsAppHandoff}
                  >
                    <MessageCircle size={16} />
                    {validating ? 'Checking live availability…' : 'Inquire on WhatsApp'}
                  </motion.button>
                  <button type="button" className="text-link-button" onClick={clear}>
                    Clear bag
                  </button>
                </div>
              </div>
            )}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
