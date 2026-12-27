import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import {
  createAdminCategory,
  deleteAdminCategory,
  fetchAdminCategories,
  updateAdminCategory,
} from '../lib/api';
import type { CategorySummary } from '../lib/types';
import { useAuthStore } from '../store/authStore';

export default function AdminCategoriesPage() {
  const qc = useQueryClient();
  const csrfToken = useAuthStore((s) => s.admin?.csrf_token ?? null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [sortOrder, setSortOrder] = useState('0');
  const [isActive, setIsActive] = useState(true);
  const [feedback, setFeedback] = useState<{ kind: 'error' | 'ok'; text: string } | null>(null);

  const { data: categories, isLoading } = useQuery({
    queryKey: ['admin-categories'],
    queryFn: fetchAdminCategories,
  });

  function resetForm() {
    setEditingId(null);
    setName('');
    setSlug('');
    setDescription('');
    setSortOrder('0');
    setIsActive(true);
  }

  function startEdit(cat: CategorySummary) {
    setEditingId(cat.id);
    setName(cat.name);
    setSlug(cat.slug);
    setDescription(cat.description ?? '');
    setSortOrder(String(cat.sort_order));
    setIsActive(cat.is_active);
    setFeedback(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    const payload = {
      name: name.trim(),
      slug: slug.trim() || null,
      description: description.trim() || null,
      sort_order: Number(sortOrder) || 0,
      is_active: isActive,
    };
    try {
      if (editingId) {
        await updateAdminCategory(editingId, payload, csrfToken);
        setFeedback({ kind: 'ok', text: 'Category updated.' });
      } else {
        await createAdminCategory(payload, csrfToken);
        setFeedback({ kind: 'ok', text: 'Category created.' });
      }
      resetForm();
      await qc.invalidateQueries({ queryKey: ['admin-categories'] });
      await qc.invalidateQueries({ queryKey: ['public-categories'] });
    } catch (err) {
      setFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Save failed.' });
    }
  }

  async function handleDelete(cat: CategorySummary) {
    setFeedback(null);
    try {
      await deleteAdminCategory(cat.id, csrfToken);
      setFeedback({ kind: 'ok', text: `Deleted "${cat.name}".` });
      await qc.invalidateQueries({ queryKey: ['admin-categories'] });
    } catch (err) {
      setFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Delete failed.' });
    }
  }

  return (
    <div className="admin-page">
      <header className="admin-page-header">
        <div>
          <p className="eyebrow">Catalogue taxonomy</p>
          <h1>Categories</h1>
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

      <div className="admin-split">
        <section className="admin-panel">
          <h2>{editingId ? 'Edit category' : 'Add category'}</h2>
          <form onSubmit={handleSubmit} className="stack-form">
            <div className="field">
              <label htmlFor="c-name">Name *</label>
              <input
                id="c-name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="c-slug">Slug (optional)</label>
              <input
                id="c-slug"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="auto-generated"
              />
            </div>
            <div className="field">
              <label htmlFor="c-desc">Description</label>
              <textarea
                id="c-desc"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="c-sort">Sort order</label>
              <input
                id="c-sort"
                type="number"
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
              />
            </div>
            <label className="checkbox-inline">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
              />
              Visible on storefront
            </label>
            <div className="form-actions">
              <button type="submit" className="button-primary btn-sm">
                <Plus size={14} /> {editingId ? 'Save changes' : 'Create category'}
              </button>
              {editingId && (
                <button type="button" className="button-secondary btn-sm" onClick={resetForm}>
                  Cancel
                </button>
              )}
            </div>
          </form>
        </section>

        <section className="admin-panel">
          <h2>Existing categories</h2>
          {isLoading ? (
            <div className="state-box">Loading…</div>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Products</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {(categories ?? []).map((cat) => (
                  <tr key={cat.id}>
                    <td>
                      <strong>{cat.name}</strong>
                      <div className="muted-copy">{cat.slug}</div>
                    </td>
                    <td className="tabular-nums">{cat.product_count}</td>
                    <td>{cat.is_active ? 'Active' : 'Hidden'}</td>
                    <td>
                      <div className="table-actions">
                        <button
                          type="button"
                          className="button-secondary btn-xs"
                          onClick={() => startEdit(cat)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="icon-chip danger"
                          aria-label={`Delete ${cat.name}`}
                          onClick={() => handleDelete(cat)}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>
    </div>
  );
}
