import { useQuery } from '@tanstack/react-query';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import StockBadge from '../components/StockBadge';
import { fetchAdminInventory, fetchAdminOverview } from '../lib/api';
import { formatPaiseToINR } from '../lib/money';

export default function AdminOverviewPage() {
  const { data: overview, isLoading } = useQuery({
    queryKey: ['admin-overview'],
    queryFn: fetchAdminOverview,
  });

  const { data: attention } = useQuery({
    queryKey: ['admin-low-stock'],
    queryFn: () => fetchAdminInventory({ stock_status: 'low_stock', page_size: 10 }),
  });

  const { data: outOfStock } = useQuery({
    queryKey: ['admin-out-stock'],
    queryFn: () => fetchAdminInventory({ stock_status: 'out_of_stock', page_size: 10 }),
  });

  if (isLoading || !overview) {
    return <div className="state-box">Loading overview…</div>;
  }

  return (
    <div className="admin-page">
      <header className="admin-page-header">
        <div>
          <p className="eyebrow">Catalogue health</p>
          <h1>Overview</h1>
        </div>
        <Link to="/admin/products" className="button-primary btn-sm">
          Manage products <ArrowRight size={14} />
        </Link>
      </header>

      <p className="admin-disclaimer">
        Counts reflect catalogue and inventory records only. No revenue or order data is tracked
        because inquiries are handled manually via WhatsApp.
      </p>

      <div className="metrics-grid">
        <div className="metric-card">
          <span>Total products</span>
          <strong className="tabular-nums">{overview.total_products}</strong>
          <small>
            {overview.active_products} active · {overview.inactive_products} draft
          </small>
        </div>
        <div className="metric-card">
          <span>Categories</span>
          <strong className="tabular-nums">{overview.total_categories}</strong>
          <small>Active &amp; archived groups</small>
        </div>
        <div className="metric-card">
          <span>Units on hand</span>
          <strong className="tabular-nums">{overview.total_units}</strong>
          <small>{overview.in_stock_count} healthy SKUs</small>
        </div>
        <div className="metric-card metric-warn">
          <span>Low stock</span>
          <strong className="tabular-nums">{overview.low_stock_count}</strong>
          <small>At or below threshold</small>
        </div>
        <div className="metric-card metric-danger">
          <span>Out of stock</span>
          <strong className="tabular-nums">{overview.out_of_stock_count}</strong>
          <small>Needs restocking</small>
        </div>
      </div>

      <div className="admin-split">
        <section className="admin-panel">
          <div className="panel-head">
            <h2>Out of stock</h2>
            <Link to="/admin/inventory?stock_status=out_of_stock" className="text-link">
              View all
            </Link>
          </div>
          {(outOfStock?.items.length ?? 0) === 0 ? (
            <p className="muted-copy">No products are currently out of stock.</p>
          ) : (
            <ul className="compact-list">
              {outOfStock!.items.map((p) => (
                <li key={p.id}>
                  <div>
                    <strong>{p.name}</strong>
                    <span className="muted-copy">{p.sku ?? 'No SKU'} · {formatPaiseToINR(p.price_paise)}</span>
                  </div>
                  <StockBadge status={p.stock_status} quantity={p.stock_quantity} />
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="admin-panel">
          <div className="panel-head">
            <h2>Low stock alerts</h2>
            <Link to="/admin/inventory?stock_status=low_stock" className="text-link">
              View all
            </Link>
          </div>
          {(attention?.items.length ?? 0) === 0 ? (
            <p className="muted-copy">All stocked products are above their low-stock threshold.</p>
          ) : (
            <ul className="compact-list">
              {attention!.items.map((p) => (
                <li key={p.id}>
                  <div>
                    <strong>{p.name}</strong>
                    <span className="muted-copy">
                      Threshold: {p.low_stock_threshold} · {formatPaiseToINR(p.price_paise)}
                    </span>
                  </div>
                  <StockBadge status={p.stock_status} quantity={p.stock_quantity} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
