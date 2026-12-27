import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Star, Trash2, Upload, X } from 'lucide-react';
import StockBadge from '../components/StockBadge';
import {
  attachProductImage,
  createAdminProduct,
  deleteAdminProduct,
  deleteProductImage,
  fetchAdminCategories,
  fetchAdminProducts,
  resolveMediaUrl,
  updateAdminProduct,
  updateProductImage,
  uploadAdminImage,
} from '../lib/api';
import { formatPaiseToINR, paiseToRupeesInput, parseRupeesToPaise } from '../lib/money';
import type { AdminProduct } from '../lib/types';
import { useAuthStore } from '../store/authStore';

interface ProductFormState {
  name: string;
  slug: string;
  description: string;
  priceRupees: string;
  originalPriceRupees: string;
  sku: string;
  category_id: string;
  is_active: boolean;
  initial_stock: string;
  low_stock_threshold: string;
  seo_title: string;
  seo_description: string;
}

const emptyForm: ProductFormState = {
  name: '',
  slug: '',
  description: '',
  priceRupees: '',
  originalPriceRupees: '',
  sku: '',
  category_id: '',
  is_active: true,
  initial_stock: '0',
  low_stock_threshold: '5',
  seo_title: '',
  seo_description: '',
};

export default function AdminProductsPage() {
  const qc = useQueryClient();
  const csrfToken = useAuthStore((s) => s.admin?.csrf_token ?? null);

  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [editing, setEditing] = useState<AdminProduct | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<ProductFormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'error' | 'ok'; text: string } | null>(null);
  const [uploading, setUploading] = useState(false);

  const { data: categories } = useQuery({
    queryKey: ['admin-categories'],
    queryFn: fetchAdminCategories,
  });

  const { data, isLoading } = useQuery({
    queryKey: ['admin-products', { q, statusFilter }],
    queryFn: () =>
      fetchAdminProducts({
        q: q || undefined,
        status: statusFilter || undefined,
        page_size: 50,
      }),
  });

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setFeedback(null);
    setShowForm(true);
  }

  function openEdit(product: AdminProduct) {
    setEditing(product);
    setForm({
      name: product.name,
      slug: product.slug,
      description: product.description,
      priceRupees: paiseToRupeesInput(product.price_paise),
      originalPriceRupees: paiseToRupeesInput(product.original_price_paise),
      sku: product.sku ?? '',
      category_id: product.category_id ?? '',
      is_active: product.is_active,
      initial_stock: String(product.stock_quantity),
      low_stock_threshold: String(product.low_stock_threshold),
      seo_title: product.seo_title ?? '',
      seo_description: product.seo_description ?? '',
    });
    setFeedback(null);
    setShowForm(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const pricePaise = parseRupeesToPaise(form.priceRupees);
    if (pricePaise === null) {
      setFeedback({ kind: 'error', text: 'Enter a valid price in rupees (e.g., 1450 or 1450.50).' });
      return;
    }
    const origPaise = form.originalPriceRupees.trim()
      ? parseRupeesToPaise(form.originalPriceRupees)
      : null;
    if (form.originalPriceRupees.trim() && origPaise === null) {
      setFeedback({ kind: 'error', text: 'Enter a valid original price in rupees.' });
      return;
    }

    setSaving(true);
    setFeedback(null);
    try {
      const common = {
        name: form.name.trim(),
        slug: form.slug.trim() || null,
        description: form.description.trim(),
        price_paise: pricePaise,
        original_price_paise: origPaise,
        sku: form.sku.trim() || null,
        category_id: form.category_id || null,
        is_active: form.is_active,
        low_stock_threshold: Math.max(0, Number(form.low_stock_threshold) || 0),
        seo_title: form.seo_title.trim() || null,
        seo_description: form.seo_description.trim() || null,
      };
      if (editing) {
        const updated = await updateAdminProduct(editing.id, common, csrfToken);
        setEditing(updated);
        setFeedback({ kind: 'ok', text: 'Product updated. Use Inventory to adjust stock.' });
      } else {
        const created = await createAdminProduct(
          { ...common, initial_stock: Math.max(0, Number(form.initial_stock) || 0) },
          csrfToken,
        );
        setEditing(created);
        setFeedback({ kind: 'ok', text: 'Product created.' });
      }
      await qc.invalidateQueries({ queryKey: ['admin-products'] });
      await qc.invalidateQueries({ queryKey: ['admin-overview'] });
    } catch (err) {
      setFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Save failed.' });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(product: AdminProduct) {
    setFeedback(null);
    try {
      await deleteAdminProduct(product.id, csrfToken);
      setFeedback({ kind: 'ok', text: `Deleted "${product.name}".` });
      if (editing?.id === product.id) {
        setShowForm(false);
        setEditing(null);
      }
      await qc.invalidateQueries({ queryKey: ['admin-products'] });
      await qc.invalidateQueries({ queryKey: ['admin-overview'] });
    } catch (err) {
      setFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Delete failed.' });
    }
  }

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !editing) return;
    setUploading(true);
    setFeedback(null);
    try {
      const asset = await uploadAdminImage(file, csrfToken);
      const image = await attachProductImage(
        editing.id,
        {
          object_key: asset.object_key,
          alt_text: editing.name,
          sort_order: editing.images.length,
          is_primary: editing.images.length === 0,
        },
        csrfToken,
      );
      setEditing({ ...editing, images: [...editing.images, image] });
      await qc.invalidateQueries({ queryKey: ['admin-products'] });
      setFeedback({ kind: 'ok', text: 'Image uploaded and attached.' });
    } catch (err) {
      setFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Upload failed.' });
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  async function handleSetPrimary(imageId: string) {
    if (!editing) return;
    try {
      await updateProductImage(editing.id, imageId, { is_primary: true }, csrfToken);
      setEditing({
        ...editing,
        images: editing.images.map((img) => ({ ...img, is_primary: img.id === imageId })),
      });
      await qc.invalidateQueries({ queryKey: ['admin-products'] });
    } catch (err) {
      setFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Action failed.' });
    }
  }

  async function handleRemoveImage(imageId: string) {
    if (!editing) return;
    try {
      await deleteProductImage(editing.id, imageId, csrfToken);
      setEditing({
        ...editing,
        images: editing.images.filter((img) => img.id !== imageId),
      });
      await qc.invalidateQueries({ queryKey: ['admin-products'] });
    } catch (err) {
      setFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Action failed.' });
    }
  }

  return (
    <div className="admin-page">
      <header className="admin-page-header">
        <div>
          <p className="eyebrow">Catalogue management</p>
          <h1>Products</h1>
        </div>
        <button type="button" className="button-primary btn-sm" onClick={openCreate}>
          <Plus size={14} /> New product
        </button>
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
          placeholder="Search name, SKU, slug…"
          aria-label="Search admin products"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by status"
        >
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Draft / Inactive</option>
        </select>
      </div>

      {showForm && (
        <section className="admin-panel mb-6">
          <div className="panel-head">
            <h2>{editing ? `Edit: ${editing.name}` : 'Create product'}</h2>
            <button
              type="button"
              className="icon-button"
              aria-label="Close form"
              onClick={() => setShowForm(false)}
            >
              <X size={18} />
            </button>
          </div>
          <form onSubmit={handleSave} className="admin-form-grid">
            <div className="field">
              <label htmlFor="p-name">Name *</label>
              <input
                id="p-name"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="p-slug">Slug (optional)</label>
              <input
                id="p-slug"
                value={form.slug}
                onChange={(e) => setForm({ ...form, slug: e.target.value })}
                placeholder="auto-generated-from-name"
              />
            </div>
            <div className="field">
              <label htmlFor="p-price">Price (₹) *</label>
              <input
                id="p-price"
                required
                value={form.priceRupees}
                onChange={(e) => setForm({ ...form, priceRupees: e.target.value })}
                placeholder="1450"
              />
            </div>
            <div className="field">
              <label htmlFor="p-orig">Original price (₹)</label>
              <input
                id="p-orig"
                value={form.originalPriceRupees}
                onChange={(e) => setForm({ ...form, originalPriceRupees: e.target.value })}
                placeholder="Optional strikethrough"
              />
            </div>
            <div className="field">
              <label htmlFor="p-sku">SKU</label>
              <input
                id="p-sku"
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="p-cat">Category</label>
              <select
                id="p-cat"
                value={form.category_id}
                onChange={(e) => setForm({ ...form, category_id: e.target.value })}
              >
                <option value="">Uncategorized</option>
                {(categories ?? []).map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
            {!editing && (
              <div className="field">
                <label htmlFor="p-stock">Initial stock</label>
                <input
                  id="p-stock"
                  type="number"
                  min="0"
                  value={form.initial_stock}
                  onChange={(e) => setForm({ ...form, initial_stock: e.target.value })}
                />
              </div>
            )}
            <div className="field">
              <label htmlFor="p-threshold">Low-stock threshold</label>
              <input
                id="p-threshold"
                type="number"
                min="0"
                value={form.low_stock_threshold}
                onChange={(e) => setForm({ ...form, low_stock_threshold: e.target.value })}
              />
            </div>
            <div className="field field-full">
              <label htmlFor="p-desc">Description *</label>
              <textarea
                id="p-desc"
                rows={3}
                required
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>
            <label className="checkbox-inline field-full">
              <input
                type="checkbox"
                checked={form.is_active}
                onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
              />
              Published (visible on public storefront)
            </label>
            <div className="form-actions field-full">
              <button type="submit" className="button-primary btn-sm" disabled={saving}>
                {saving ? 'Saving…' : editing ? 'Save changes' : 'Create product'}
              </button>
              <button
                type="button"
                className="button-secondary btn-sm"
                onClick={() => setShowForm(false)}
              >
                Cancel
              </button>
            </div>
          </form>

          {editing && (
            <div className="image-manager">
              <div className="panel-head">
                <h3>Product images</h3>
                <label className="button-secondary btn-sm upload-label">
                  <Upload size={14} /> {uploading ? 'Uploading…' : 'Upload image'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleImageUpload}
                    hidden
                  />
                </label>
              </div>
              <div className="image-manager-grid">
                {editing.images.map((img) => (
                  <div key={img.id} className="image-tile">
                    <img src={resolveMediaUrl(img.url)} alt={img.alt_text} />
                    <div className="image-tile-actions">
                      <button
                        type="button"
                        className={`icon-chip ${img.is_primary ? 'active' : ''}`}
                        onClick={() => handleSetPrimary(img.id)}
                        title={img.is_primary ? 'Primary image' : 'Set as primary'}
                      >
                        <Star size={12} /> {img.is_primary ? 'Primary' : 'Make primary'}
                      </button>
                      <button
                        type="button"
                        className="icon-chip danger"
                        aria-label="Remove image"
                        onClick={() => handleRemoveImage(img.id)}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {isLoading ? (
        <div className="state-box">Loading products…</div>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>Category</th>
                <th>Price</th>
                <th>Stock</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {(data?.items ?? []).map((product) => (
                <tr key={product.id}>
                  <td>
                    <div className="table-product">
                      <img
                        src={resolveMediaUrl(product.primary_image_url)}
                        alt=""
                        className="table-thumb"
                      />
                      <div>
                        <strong>{product.name}</strong>
                        <span className="muted-copy">{product.sku ?? product.slug}</span>
                      </div>
                    </div>
                  </td>
                  <td>{product.category_name ?? '—'}</td>
                  <td className="tabular-nums">{formatPaiseToINR(product.price_paise)}</td>
                  <td>
                    <StockBadge status={product.stock_status} quantity={product.stock_quantity} />
                    <span className="muted-copy ml-2 tabular-nums">({product.stock_quantity})</span>
                  </td>
                  <td>{product.is_active ? 'Active' : 'Draft'}</td>
                  <td>
                    <div className="table-actions">
                      <button
                        type="button"
                        className="button-secondary btn-xs"
                        onClick={() => openEdit(product)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="icon-chip danger"
                        aria-label={`Delete ${product.name}`}
                        onClick={() => handleDelete(product)}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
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
