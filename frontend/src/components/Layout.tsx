import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { Menu, ShoppingBag, X } from 'lucide-react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { fetchStorefrontConfig } from '../lib/api';
import { useCartStore } from '../store/cartStore';
import CartDrawer from './CartDrawer';
import { EDITORIAL_EASE } from './MotionPrimitives';

export default function Layout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  const items = useCartStore((s) => s.items);
  const setOpen = useCartStore((s) => s.setOpen);
  const cartCount = items.reduce((sum, i) => sum + i.quantity, 0);

  const { data: store } = useQuery({
    queryKey: ['storefront-config'],
    queryFn: fetchStorefrontConfig,
  });
  const storeName = store?.store_name ?? 'Memyara';

  return (
    <div className="min-h-screen bg-page text-text flex flex-col">
      <div className="announcement">
        Handcrafted objects for slow, intentional living · Direct WhatsApp inquiry
      </div>

      <header className="site-header">
        <button
          className="icon-button mobile-menu"
          type="button"
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={menuOpen}
          aria-controls="mobile-navigation"
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? <X size={20} strokeWidth={1.5} /> : <Menu size={20} strokeWidth={1.5} />}
        </button>

        <nav className="desktop-nav" aria-label="Main navigation">
          <NavLink to="/catalog">Shop</NavLink>
          <a href="/#categories">Collections</a>
          <a href="/#story">Journal</a>
        </nav>

        <Link className="wordmark" to="/" aria-label={`${storeName} home`}>
          {storeName}
        </Link>

        <div className="header-actions">
          <button
            type="button"
            className="cart-trigger"
            onClick={() => setOpen(true)}
            aria-label={`Open bag (${cartCount} items)`}
          >
            <ShoppingBag size={16} strokeWidth={1.5} />
            <span className="cart-trigger-label">Bag</span>
            <span className="cart-count tabular-nums">{cartCount}</span>
          </button>
        </div>

        <nav
          className="mobile-nav"
          id="mobile-navigation"
          aria-label="Mobile navigation"
          hidden={!menuOpen}
        >
          <Link to="/catalog" onClick={() => setMenuOpen(false)}>Shop All</Link>
          <a href="/#categories" onClick={() => setMenuOpen(false)}>Collections</a>
          <a href="/#story" onClick={() => setMenuOpen(false)}>Our Story</a>
          <Link to="/admin" onClick={() => setMenuOpen(false)}>Seller Admin</Link>
        </nav>
      </header>

      <main className="flex-1">
        <AnimatePresence mode="wait">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.28, ease: EDITORIAL_EASE }}
          >
            <Outlet context={{ store }} />
          </motion.div>
        </AnimatePresence>
      </main>

      <footer className="site-footer">
        <div className="footer-inner">
          <div className="footer-brand-col">
            <Link className="wordmark footer-wordmark" to="/">
              {storeName}
            </Link>
            <p className="footer-tagline">
              Quiet, enduring pieces for the table and home — made to be held, used, and kept.
            </p>
          </div>
          <div className="footer-nav-cols">
            <div>
              <h4>Explore</h4>
              <Link to="/catalog">All Products</Link>
              <Link to="/catalog?category=ceramics">Ceramics</Link>
              <Link to="/catalog?category=textiles">Textiles</Link>
              <Link to="/catalog?category=tableware">Tableware</Link>
            </div>
            <div>
              <h4>Store</h4>
              <a href="/#story">Our Story</a>
              <Link to="/catalog?category=home-fragrance">Home Fragrance</Link>
              <Link to="/admin">Seller Admin</Link>
            </div>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} {storeName}. All rights reserved.</span>
          <span>Prices in INR · Direct inquiry via WhatsApp</span>
        </div>
      </footer>

      <CartDrawer store={store} />
    </div>
  );
}
