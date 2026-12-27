import { useQuery } from '@tanstack/react-query';
import { ArrowRight, ArrowUpRight, MessageCircle, ShieldCheck, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import ProductCard from '../components/ProductCard';
import { fetchPublicCategories, fetchPublicProducts, resolveMediaUrl } from '../lib/api';

const CATEGORY_FALLBACK: Record<string, string> = {
  ceramics: '/assets/products/vase-1.png',
  textiles: '/assets/products/throw-1.png',
  tableware: '/assets/products/board-1.png',
  'home-fragrance': '/assets/products/candle-1.png',
};

export default function HomePage() {
  const { data: categories } = useQuery({
    queryKey: ['public-categories'],
    queryFn: fetchPublicCategories,
  });

  const { data: productsData, isLoading, isError } = useQuery({
    queryKey: ['featured-products'],
    queryFn: () => fetchPublicProducts({ page: 1, page_size: 8, sort: 'newest' }),
  });

  const featured = productsData?.items ?? [];

  return (
    <>
      <section className="hero-editorial" aria-labelledby="hero-title">
        <img
          className="hero-bg-photo"
          src="/assets/hero/hero-editorial.png"
          alt="Handcrafted stoneware vessels and raw linen on a sunlit limestone table"
        />
        <div className="hero-scrim" aria-hidden="true" />
        <div className="hero-content">
          <p className="hero-eyebrow">Autumn — Winter Edit</p>
          <h1 id="hero-title">
            Quiet objects for <em>grounded</em> living.
          </h1>
          <p className="hero-lead">
            Small-batch stoneware, raw linen, carved teak, and botanical fragrance — chosen with
            restraint and reserved personally over WhatsApp.
          </p>
          <div className="hero-actions">
            <Link className="btn-hero-primary" to="/catalog">
              Explore the collection <ArrowRight size={15} />
            </Link>
            <a className="btn-hero-ghost" href="#categories">
              Shop by craft
            </a>
          </div>
        </div>
      </section>

      <section className="pillars-strip" aria-label="Store highlights">
        <div className="pillar">
          <Sparkles size={16} strokeWidth={1.4} />
          <span>Small-batch natural materials</span>
        </div>
        <div className="pillar">
          <ShieldCheck size={16} strokeWidth={1.4} />
          <span>Live server-verified pricing &amp; stock</span>
        </div>
        <div className="pillar">
          <MessageCircle size={16} strokeWidth={1.4} />
          <span>Direct, personal WhatsApp inquiry</span>
        </div>
      </section>

      <section className="home-section" id="categories" aria-labelledby="categories-title">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Curated departments</p>
            <h2 id="categories-title">Shop by Collection</h2>
          </div>
          <Link className="editorial-link" to="/catalog">
            View all <ArrowUpRight size={15} />
          </Link>
        </div>

        <div className="categories-grid">
          {(categories ?? []).map((cat) => (
            <Link
              key={cat.id}
              to={`/catalog?category=${encodeURIComponent(cat.slug)}`}
              className="category-card"
            >
              <img
                src={resolveMediaUrl(CATEGORY_FALLBACK[cat.slug] ?? cat.image_url)}
                alt={cat.name}
                loading="lazy"
              />
              <div className="category-card-scrim" aria-hidden="true" />
              <div className="category-card-label">
                <h3>{cat.name}</h3>
                <span>{cat.product_count} piece{cat.product_count === 1 ? '' : 's'}</span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="home-section home-section-surface" id="collection" aria-labelledby="collection-title">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Selected pieces</p>
            <h2 id="collection-title">The Edit</h2>
          </div>
          <Link className="editorial-link" to="/catalog">
            Browse full catalogue <ArrowRight size={15} />
          </Link>
        </div>

        {isLoading && <div className="state-box">Loading collection…</div>}
        {isError && (
          <div className="state-box state-error">
            Unable to load products right now. Please make sure the API server is running.
          </div>
        )}
        {!isLoading && !isError && featured.length === 0 && (
          <div className="empty-collection">
            <h3>New pieces arriving soon.</h3>
            <p>Our collection is being curated. Check back shortly.</p>
          </div>
        )}
        {!isLoading && featured.length > 0 && (
          <div className="products-grid">
            {featured.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>

      <section className="home-section story-band" id="story" aria-labelledby="story-title">
        <div className="story-grid">
          <div className="story-media">
            <img
              src="/assets/about/story-editorial.png"
              alt="Artisan stoneware vessels arranged on warm studio shelves in golden sunlight"
              loading="lazy"
            />
          </div>
          <div className="story-copy">
            <p className="eyebrow">Our philosophy</p>
            <h2 id="story-title">
              Less, but with <em>meaning.</em>
            </h2>
            <p>
              We believe the objects around us shape the rhythm of our days. Our edit focuses on
              honest clay, unbleached flax, reclaimed wood, and quiet botanical scents crafted to
              age gracefully.
            </p>
            <p>
              Rather than impersonal checkout forms, every selection opens a direct WhatsApp
              conversation with us so we can verify availability and share care or shipping details
              personally.
            </p>
            <Link className="button-secondary" to="/catalog">
              Explore all pieces <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
