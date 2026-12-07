import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowDown, ArrowRight, Menu, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { fetchStorefrontConfig } from './lib/api';

export default function App() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { data: store, isError } = useQuery({
    queryKey: ['storefront-config'],
    queryFn: fetchStorefrontConfig,
  });
  const storeName = store?.store_name ?? 'Your Store';

  return (
    <div className="min-h-screen bg-page text-text">
      <div className="announcement">
        Thoughtful pieces, made for the everyday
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
          <a href="#collection">Shop</a>
          <a href="#story">Our story</a>
        </nav>
        <Link className="wordmark" to="/" aria-label={`${storeName} home`}>
          {storeName}
        </Link>
        <span className="header-space" />
        <nav
          className="mobile-nav"
          id="mobile-navigation"
          aria-label="Mobile navigation"
          hidden={!menuOpen}
        >
          <a href="#collection" onClick={() => setMenuOpen(false)}>Shop</a>
          <a href="#story" onClick={() => setMenuOpen(false)}>Our story</a>
        </nav>
      </header>

      <main>
        <section className="hero" aria-labelledby="hero-title">
          <div className="hero-copy">
            <p className="eyebrow">A slower kind of shopping</p>
            <h1 id="hero-title">Find a little more <em>ground</em> in every day.</h1>
            <p className="hero-description">
              Considered essentials for living well, chosen with care and made to be kept.
            </p>
            <a className="button-primary" href="#collection">
              Explore the collection <ArrowRight size={16} />
            </a>
            {isError && (
              <p className="connection-note" role="status">
                Store details are offline right now. Please try again shortly.
              </p>
            )}
          </div>
          <div className="hero-art" role="img" aria-label="Abstract earthy shapes representing the collection">
            <div className="art-sun" />
            <div className="art-vessel" />
            <div className="art-stem art-stem-one" />
            <div className="art-stem art-stem-two" />
            <span className="art-caption">A PLACE TO BEGIN</span>
          </div>
          <a className="scroll-cue" href="#collection">
            <span>Scroll to explore</span><ArrowDown size={14} />
          </a>
        </section>

        <section className="collection-section" id="collection" aria-labelledby="collection-title">
          <div className="section-heading">
            <div>
              <p className="eyebrow">A considered edit</p>
              <h2 id="collection-title">The collection</h2>
            </div>
            <a className="text-link" href="#story">Discover our point of view <ArrowRight size={15} /></a>
          </div>
          <div className="empty-collection">
            <span className="empty-mark" aria-hidden="true">✳</span>
            <h3>Good things are taking shape.</h3>
            <p>Our first collection is being prepared. Check back soon to discover what’s here.</p>
          </div>
        </section>

        <section className="story-section" id="story" aria-labelledby="story-title">
          <p className="eyebrow">Made for living</p>
          <h2 id="story-title">Less, but with <em>meaning.</em></h2>
          <p>
            We believe the things around us can make the everyday feel more intentional.
            Our edit is guided by natural materials, lasting design, and the simple pleasure
            of choosing well.
          </p>
        </section>
      </main>

      <footer className="site-footer">
        <Link className="wordmark footer-wordmark" to="/">{storeName}</Link>
        <span>Thoughtful everyday living.</span>
        <span className="footer-note">© {new Date().getFullYear()} {storeName}</span>
      </footer>
    </div>
  );
}
