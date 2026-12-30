import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { StaggerGrid, StaggerItem } from '../components/MotionPrimitives';
import ProductCard from '../components/ProductCard';
import { fetchPublicCategories, fetchPublicProducts } from '../lib/api';
import { parseRupeesToPaise } from '../lib/money';
import type { SortOption } from '../lib/types';

export default function CatalogPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQ = searchParams.get('q') ?? '';

  const [qInput, setQInput] = useState(initialQ);
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [page, setPage] = useState(1);

  const category = searchParams.get('category') ?? '';
  const q = searchParams.get('q') ?? '';
  const sort = ((searchParams.get('sort') as SortOption) || 'newest') as SortOption;

  const minPaise = useMemo(() => parseRupeesToPaise(minPrice) ?? undefined, [minPrice]);
  const maxPaise = useMemo(() => parseRupeesToPaise(maxPrice) ?? undefined, [maxPrice]);

  const { data: categories } = useQuery({
    queryKey: ['public-categories'],
    queryFn: fetchPublicCategories,
  });

  const { data, isLoading, isError } = useQuery({
    queryKey: ['public-products', { q, category, sort, minPaise, maxPaise, inStockOnly, page }],
    queryFn: () =>
      fetchPublicProducts({
        q: q || undefined,
        category: category || undefined,
        sort,
        min_price_paise: minPaise,
        max_price_paise: maxPaise,
        in_stock: inStockOnly || undefined,
        page,
        page_size: 12,
      }),
  });

  function updateParam(key: string, value: string) {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    setSearchParams(next);
    setPage(1);
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    updateParam('q', qInput.trim());
  }

  function clearFilters() {
    setQInput('');
    setMinPrice('');
    setMaxPrice('');
    setInStockOnly(false);
    setSearchParams({});
    setPage(1);
  }

  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.page_size)) : 1;
  const hasFilters = Boolean(q || category || minPrice || maxPrice || inStockOnly);

  return (
    <div className="page-container">
      <div className="catalog-header">
        <div>
          <p className="eyebrow">The storefront</p>
          <h1>Catalogue</h1>
          <p className="catalog-subtitle">
            {data ? `${data.total} piece${data.total === 1 ? '' : 's'} available to browse` : 'Explore our curated collection.'}
          </p>
        </div>

        <form className="search-bar" onSubmit={handleSearchSubmit} role="search">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            value={qInput}
            onChange={(e) => setQInput(e.target.value)}
            placeholder="Search products…"
            aria-label="Search products"
          />
          <button type="submit" className="button-primary btn-sm">
            Search
          </button>
        </form>
      </div>

      <div className="filter-bar" aria-label="Filter products">
        <div className="filter-group">
          <span className="filter-label">
            <SlidersHorizontal size={14} aria-hidden="true" /> Category
          </span>
          <select
            value={category}
            onChange={(e) => updateParam('category', e.target.value)}
            aria-label="Filter by category"
          >
            <option value="">All categories</option>
            {(categories ?? []).map((cat) => (
              <option key={cat.id} value={cat.slug}>
                {cat.name} ({cat.product_count})
              </option>
            ))}
          </select>
        </div>

        <div className="filter-group price-inputs">
          <span className="filter-label">Price (₹)</span>
          <input
            type="number"
            min="0"
            placeholder="Min"
            value={minPrice}
            onChange={(e) => {
              setMinPrice(e.target.value);
              setPage(1);
            }}
            aria-label="Minimum price in rupees"
          />
          <span>–</span>
          <input
            type="number"
            min="0"
            placeholder="Max"
            value={maxPrice}
            onChange={(e) => {
              setMaxPrice(e.target.value);
              setPage(1);
            }}
            aria-label="Maximum price in rupees"
          />
        </div>

        <label className="checkbox-inline">
          <input
            type="checkbox"
            checked={inStockOnly}
            onChange={(e) => {
              setInStockOnly(e.target.checked);
              setPage(1);
            }}
          />
          In stock only
        </label>

        <div className="filter-group ml-auto">
          <span className="filter-label">Sort</span>
          <select
            value={sort}
            onChange={(e) => updateParam('sort', e.target.value)}
            aria-label="Sort products"
          >
            <option value="newest">Newest</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
          </select>
        </div>

        {hasFilters && (
          <button type="button" className="text-link-button" onClick={clearFilters}>
            <X size={14} /> Clear
          </button>
        )}
      </div>

      {isLoading && <div className="state-box">Loading catalogue…</div>}
      {isError && (
        <div className="state-box state-error">
          Could not load products. Please ensure the backend server is running.
        </div>
      )}
      {!isLoading && !isError && (data?.items.length ?? 0) === 0 && (
        <div className="empty-collection">
          <h3>No matching products found.</h3>
          <p>Try adjusting your search or clearing the active filters.</p>
          {hasFilters && (
            <button type="button" className="button-secondary btn-sm mt-4" onClick={clearFilters}>
              Reset filters
            </button>
          )}
        </div>
      )}
      {!isLoading && (data?.items.length ?? 0) > 0 && (
        <>
          <StaggerGrid className="products-grid" stagger={0.055}>
            {data!.items.map((product) => (
              <StaggerItem key={product.id}>
                <ProductCard product={product} />
              </StaggerItem>
            ))}
          </StaggerGrid>
          {totalPages > 1 && (
            <nav className="pagination" aria-label="Pagination">
              <button
                type="button"
                className="button-secondary btn-sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                Previous
              </button>
              <span className="tabular-nums">
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                className="button-secondary btn-sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </button>
            </nav>
          )}
        </>
      )}
    </div>
  );
}
