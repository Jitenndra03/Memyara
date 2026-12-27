import { useQuery } from '@tanstack/react-query';
import { fetchInventoryMovements } from '../lib/api';

export default function AdminMovementsPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['admin-movements'],
    queryFn: () => fetchInventoryMovements({ page: 1, page_size: 100 }),
  });

  return (
    <div className="admin-page">
      <header className="admin-page-header">
        <div>
          <p className="eyebrow">Immutable audit ledger</p>
          <h1>Inventory Movements</h1>
        </div>
      </header>

      {isLoading ? (
        <div className="state-box">Loading movement history…</div>
      ) : (data?.items.length ?? 0) === 0 ? (
        <div className="state-box">No inventory movements recorded yet.</div>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Time (UTC)</th>
                <th>Product</th>
                <th>Previous</th>
                <th>Delta</th>
                <th>New</th>
                <th>Reason</th>
                <th>Actor</th>
              </tr>
            </thead>
            <tbody>
              {data!.items.map((m) => (
                <tr key={m.id}>
                  <td className="tabular-nums muted-copy">
                    {new Date(m.created_at).toLocaleString('en-IN', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}
                  </td>
                  <td>
                    <strong>{m.product_name}</strong>
                    {m.product_sku && <div className="muted-copy">{m.product_sku}</div>}
                  </td>
                  <td className="tabular-nums">{m.previous_quantity}</td>
                  <td
                    className={`tabular-nums delta ${m.change_amount > 0 ? 'delta-pos' : 'delta-neg'}`}
                  >
                    {m.change_amount > 0 ? `+${m.change_amount}` : m.change_amount}
                  </td>
                  <td className="tabular-nums"><strong>{m.new_quantity}</strong></td>
                  <td>{m.reason}</td>
                  <td className="muted-copy">{m.admin_email}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
