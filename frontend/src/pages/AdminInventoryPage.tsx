import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import StockBadge from '../components/StockBadge';
import {
  createInventoryAdjustment,
  fetchAdminInventory,
} from '../lib/api';
import type { AdminProduct } from '../lib/types';
import { useAuthStore } from '../store/authStore';

export default function AdminInventoryPage() {
  const qc = useQueryClient();
  const csrfToken = useAuthStore((s) => s.admin?.csrf_token ?? null);
  const [searchParams, setSearchParams] = useSearchParams();
  const stockStatus = searchParams.get('stock_status') ?? '';

  const [q, setQ] = useState('');
  const [selected, setSelected] = useState<AdminProduct | null>(null);
  const [delta, setDelta] = useState('');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'error' | 'ok'; text: string } | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-inventory', { q, stockStatus }],
    queryFn: () =>
      fetchAdminInventory({
        q: q || undefined,
        stock_status: stockStatus || undefined,
        page_size: 50,
      }),
  });

  async function handleAdjust(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    const changeAmount = Number(delta);
    if (!Number.isInteger(changeAmount) || changeAmount === 0) {
      setFeedback({ kind: 'error', text: 'Enter a non-zero whole number (e.g., +10 or -2).' });
      return;
    }
    if (!reason.trim()) {
      setFeedback({ kind: 'error', text: 'A reason is required for every adjustment.' });
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      const result = await createInventoryAdjustment(
        {
          product_id: selected.id,
          change_amount: changeAmount,
          reason: reason.trim(),
          request_key: crypto.randomUUID(),
        },
        csrfToken,
      );
      setFeedback({
        kind: 'ok',
        text: `Adjusted "${selected.name}" from ${result.movement.previous_quantity} to ${result.stock_quantity}.`,
      });
      setDelta('');
      setReason('');
      setSelected(null);
      await qc.invalidateQueries({ queryKey: ['admin-inventory'] });
      await qc.invalidateQueries({ queryKey: ['admin-movements'] });
      await qc.invalidateQueries({ queryKey: ['admin-overview'] });
    } catch (err) {
      setFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Adjustment failed.' });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="admin-page">
      <header className="admin-page-header">
        <div>
          <p className="eyebrow">Transactional stock control</p>
          <h1>Inventory</h1>
        </div>
      </header>

      {feedback && (
        <div
          className={`inline-alert ${feedback.kind === 'error' ? 'inline-alert-error' : 'inline-alert-ok'}`}
          role="status"
        >
          {feedback.text}
        </div>
      )}

      <div className="filter-bar">
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search product or SKU…"
        />
        <select
          value={stockStatus}
          onChange={(e) => {
            const next = new URLSearchParams(searchParams);
            if (e.target.value) next.set('stock_status', e.target.value);
            else next.delete('stock_status');
            setSearchParams(next);
          }}
        >
          <option value="">All stock states</option>
          <option value="in_stock">In stock</option>
          <option value="low_stock">Low stock</option>
          <option value="out_of_stock">Out of stock</option>
        </select>
      </div>

      {selected && (
        <section className="admin-panel mb-6">
          <div className="panel-head">
            <h2>
              Adjust stock: {selected.name}{' '}
              <span className="muted-copy">(current: {selected.stock_quantity})</span>
            </h2>
          </div>
          <form onSubmit={handleAdjust} className="admin-form-grid">
            <div className="field">
              <label htmlFor="adj-delta">Change amount (signed integer) *</label>
              <input
                id="adj-delta"
                type="number"
                required
                value={delta}
                onChange={(e) => setDelta(e.target.value)}
                placeholder="e.g. 5 to restock, -1 to deduct"
              />
            </div>
            <div className="field">
              <label htmlFor="adj-reason">Reason *</label>
              <input
                id="adj-reason"
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Confirmed WhatsApp sale or supplier restock"
              />
            </div>
            <div className="form-actions field-full">
              <button type="submit" className="button-primary btn-sm" disabled={saving}>
                {saving ? 'Recording…' : 'Commit adjustment'}
              </button>
              <button
                type="button"
                className="button-secondary btn-sm"
                onClick={() => setSelected(null)}
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      {isLoading ? (
        <div className="state-box">Loading inventory…</div>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>SKU</th>
                <th>On hand</th>
                <th>Threshold</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {(data?.items ?? []).map((p) => (
                <tr key={p.id}>
                  <td><strong>{p.name}</strong></td>
                  <td className="muted-copy">{p.sku ?? '—'}</td>
                  <td className="tabular-nums"><strong>{p.stock_quantity}</strong></td>
                  <td className="tabular-nums">{p.low_stock_threshold}</td>
                  <td><StockBadge status={p.stock_status} /></td>
                  <td>
                    <button
                      type="button"
                      className="button-secondary btn-xs"
                      onClick={() => {
                        setSelected(p);
                        setFeedback(null);
                      }}
                    >
                      Adjust
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
