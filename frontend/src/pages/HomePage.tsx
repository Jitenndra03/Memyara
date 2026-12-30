import { useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion, useScroll, useTransform } from 'framer-motion';
import { ArrowDown, ArrowRight, ArrowUpRight, MessageCircle, ShieldCheck, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import AmbientParticles from '../components/AmbientParticles';
import { EDITORIAL_EASE, Reveal, StaggerGrid, StaggerItem } from '../components/MotionPrimitives';
import ProductCard from '../components/ProductCard';
import { fetchPublicCategories, fetchPublicProducts, resolveMediaUrl } from '../lib/api';

const CATEGORY_FALLBACK: Record<string, string> = {
  ceramics: '/assets/products/vase-1.png',
  textiles: '/assets/products/throw-1.png',
  tableware: '/assets/products/board-1.png',
  'home-fragrance': '/assets/products/candle-1.png',
};

export default function HomePage() {
  const heroRef = useRef<HTMLElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  const bgY = useTransform(scrollYProgress, [0, 1], ['0%', '16%']);
  const bgScale = useTransform(scrollYProgress, [0, 1], [1.03, 1.12]);
  const copyY = useTransform(scrollYProgress, [0, 1], ['0%', '18%']);
  const copyOpacity = useTransform(scrollYProgress, [0, 0.85], [1, 0]);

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
      <section ref={heroRef} className="hero-editorial" aria-labelledby="hero-title">
        <motion.img
          className="hero-bg-photo"
          src="/assets/hero/hero-editorial.png"
          alt="Handcrafted stoneware vessels and raw linen on a sunlit limestone table"
          style={{ y: bgY, scale: bgScale }}
          initial={{ scale: 1.1, opacity: 0.7 }}
          animate={{ scale: 1.03, opacity: 1 }}
          transition={{ duration: 1.25, ease: EDITORIAL_EASE }}
        />
        <div className="hero-scrim" aria-hidden="true" />
        <AmbientParticles count={46} />

        <motion.div className="hero-content" style={{ y: copyY, opacity: copyOpacity }}>
          <motion.p
            className="hero-eyebrow"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.15, ease: EDITORIAL_EASE }}
          >
            Autumn — Winter Edit
          </motion.p>
          <motion.h1
            id="hero-title"
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, delay: 0.28, ease: EDITORIAL_EASE }}
          >
            Quiet objects for <em>grounded</em> living.
          </motion.h1>
          <motion.p
            className="hero-lead"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.45, ease: EDITORIAL_EASE }}
          >
            Small-batch stoneware, raw linen, carved teak, and botanical fragrance — chosen with
            restraint and reserved personally over WhatsApp.
          </motion.p>
          <motion.div
            className="hero-actions"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.75, delay: 0.62, ease: EDITORIAL_EASE }}
          >
            <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }}>
              <Link className="btn-hero-primary" to="/catalog">
                Explore the collection <ArrowRight size={15} />
              </Link>
            </motion.div>
            <a className="btn-hero-ghost" href="#categories">
              Shop by craft
            </a>
          </motion.div>
        </motion.div>

        <motion.a
          href="#categories"
          className="hero-scroll-hint"
          aria-label="Scroll to collections"
          initial={{ opacity: 0 }}
          animate={{ opacity: 0.85, y: [0, 7, 0] }}
          transition={{
            opacity: { delay: 1.0, duration: 0.6 },
            y: { delay: 1.2, duration: 2.2, repeat: Infinity, ease: 'easeInOut' },
          }}
        >
          <span>Scroll</span>
          <ArrowDown size={13} strokeWidth={1.5} />
        </motion.a>
      </section>

      <Reveal y={14} className="pillars-strip" >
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
      </Reveal>

      <section className="home-section" id="categories" aria-labelledby="categories-title">
        <Reveal className="section-heading">
          <div>
            <p className="eyebrow">Curated departments</p>
            <h2 id="categories-title">Shop by Collection</h2>
          </div>
          <Link className="editorial-link" to="/catalog">
            View all <ArrowUpRight size={15} />
          </Link>
        </Reveal>

        <StaggerGrid className="categories-grid" stagger={0.09}>
          {(categories ?? []).map((cat) => (
            <StaggerItem key={cat.id}>
              <Link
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
            </StaggerItem>
          ))}
        </StaggerGrid>
      </section>

      <section className="home-section home-section-surface" id="collection" aria-labelledby="collection-title">
        <Reveal className="section-heading">
          <div>
            <p className="eyebrow">Selected pieces</p>
            <h2 id="collection-title">The Edit</h2>
          </div>
          <Link className="editorial-link" to="/catalog">
            Browse full catalogue <ArrowRight size={15} />
          </Link>
        </Reveal>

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
          <StaggerGrid className="products-grid" stagger={0.07}>
            {featured.map((product) => (
              <StaggerItem key={product.id}>
                <ProductCard product={product} />
              </StaggerItem>
            ))}
          </StaggerGrid>
        )}
      </section>

      <section className="home-section story-band" id="story" aria-labelledby="story-title">
        <div className="story-grid">
          <motion.div
            className="story-media"
            initial={{ opacity: 0, clipPath: 'inset(8% 0% 0% 0%)' }}
            whileInView={{ opacity: 1, clipPath: 'inset(0% 0% 0% 0%)' }}
            viewport={{ once: true, amount: 'some' }}
            transition={{ duration: 0.95, ease: EDITORIAL_EASE }}
          >
            <img
              src="/assets/about/story-editorial.png"
              alt="Artisan stoneware vessels arranged on warm studio shelves in golden sunlight"
              loading="lazy"
            />
          </motion.div>
          <Reveal delay={0.14} className="story-copy">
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
            <motion.div style={{ display: 'inline-block' }} whileHover={{ x: 3 }} whileTap={{ scale: 0.97 }}>
              <Link className="button-secondary" to="/catalog">
                Explore all pieces <ArrowRight size={15} />
              </Link>
            </motion.div>
          </Reveal>
        </div>
      </section>
    </>
  );
}
