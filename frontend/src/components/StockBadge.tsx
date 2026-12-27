import type { StockStatus } from '../lib/types';

export default function StockBadge({
  status,
  quantity,
}: {
  status: StockStatus;
  quantity?: number;
}) {
  if (status === 'out_of_stock') {
    return <span className="stock-badge stock-out">Out of stock</span>;
  }
  if (status === 'low_stock') {
    return (
      <span className="stock-badge stock-low">
        Low stock{quantity !== undefined ? ` (${quantity} left)` : ''}
      </span>
    );
  }
  return <span className="stock-badge stock-in">In stock</span>;
}
