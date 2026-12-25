import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, Search, X, UploadCloud } from 'lucide-react';
import { api, formatCurrency, getErrorMessage } from '../../lib/api';
import { Category, Product } from '../../lib/types';
import { useStore } from '../../context/StoreContext';
import { useToast } from '../../context/ToastContext';
import { SafeImage } from '../../components/SafeImage';

interface ProductFormState {
  name: string;
  description: string;
  price: string;
  categoryId: string;
  imagesText: string;
  stock: string;
  sku: string;
  tagsText: string;
  dimensions: string;
  materials: string;
  isAvailable: boolean;
  isActive: boolean;
  isFeatured: boolean;
  isBestSeller: boolean;
}

const EMPTY_FORM: ProductFormState = {
  name: '',
  description: '',
  price: '1',
  categoryId: '',
  imagesText: '',
  stock: '1',
  sku: '',
  tagsText: '',
  dimensions: '',
  materials: '',
  isAvailable: true,
  isActive: true,
  isFeatured: false,
  isBestSeller: false,
};

export function AdminProducts() {
  const { settings, refreshStore } = useStore();
  const { showToast } = useToast();

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [availFilter, setAvailFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState<ProductFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [cloudinaryReady, setCloudinaryReady] = useState(false);
  const [cloudinaryMsg, setCloudinaryMsg] = useState('');
  const [uploading, setUploading] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [prodRes, catRes] = await Promise.all([
        api.get('/products', {
          params: {
            includeInactive: 'true',
            limit: 100,
            search: search.trim() || undefined,
            category: catFilter !== 'all' ? catFilter : undefined,
            availability: availFilter !== 'all' ? availFilter : undefined,
          },
        }),
        api.get('/categories', { params: { includeInactive: 'true' } }),
      ]);
      setProducts(prodRes.data?.products || []);
      setCategories(catRes.data?.categories || []);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [search, catFilter, availFilter, showToast]);

  useEffect(() => {
    const t = window.setTimeout(() => void loadData(), 150);
    return () => window.clearTimeout(t);
  }, [loadData]);

  useEffect(() => {
    api
      .get('/uploads/status')
      .then((res) => {
        setCloudinaryReady(Boolean(res.data?.cloudinaryConfigured));
        setCloudinaryMsg(res.data?.message || '');
      })
      .catch(() => undefined);
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM, categoryId: categories[0]?.id || '' });
    setModalOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    setForm({
      name: p.name,
      description: p.description,
      price: String(p.price),
      categoryId: p.categoryId,
      imagesText: p.images.join('\n'),
      stock: String(p.stock),
      sku: p.sku,
      tagsText: p.tags.join(', '),
      dimensions: p.dimensions || '',
      materials: p.materials || '',
      isAvailable: p.isAvailable,
      isActive: p.isActive,
      isFeatured: p.isFeatured,
      isBestSeller: p.isBestSeller,
    });
    setModalOpen(true);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!cloudinaryReady) {
      showToast(cloudinaryMsg || 'Cloudinary is not configured. Paste an image URL instead.', 'error');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      showToast('Please choose an image smaller than 4 MB.', 'error');
      return;
    }
    setUploading(true);
    try {
      const dataUri = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Failed to read image file.'));
        reader.readAsDataURL(file);
      });
      const res = await api.post('/admin/uploads', { dataUri });
      const url = res.data.url as string;
      setForm((prev) => ({
        ...prev,
        imagesText: prev.imagesText.trim() ? `${prev.imagesText.trim()}\n${url}` : url,
      }));
      showToast('Image uploaded to Cloudinary.');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = form.name.trim();
    const trimmedDesc = form.description.trim();
    const parsedPrice = Number(form.price);
    const parsedStock = Number(form.stock);
    if (trimmedName.length < 2) {
      showToast('Product name must be at least 2 characters.', 'error');
      return;
    }
    if (trimmedDesc.length < 10) {
      showToast('Description must be at least 10 characters.', 'error');
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      showToast('Enter a valid non-negative price.', 'error');
      return;
    }
    if (!Number.isInteger(parsedStock) || parsedStock < 0) {
      showToast('Stock must be a non-negative whole number.', 'error');
      return;
    }
    const images = form.imagesText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    if (images.length === 0) {
      showToast('Add at least one image URL.', 'error');
      return;
    }
    const invalidImage = images.find(
      (u) => !/^https?:\/\//i.test(u) && !(u.startsWith('/') && !u.startsWith('//'))
    );
    if (invalidImage) {
      showToast('Each image URL must start with https://, http://, or /.', 'error');
      return;
    }
    const payload = {
      name: trimmedName,
      description: trimmedDesc,
      price: parsedPrice,
      categoryId: form.categoryId,
      images,
      stock: Number(form.stock),
      sku: form.sku.trim(),
      tags: form.tagsText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      dimensions: form.dimensions.trim(),
      materials: form.materials.trim(),
      isAvailable: form.isAvailable,
      isActive: form.isActive,
      isFeatured: form.isFeatured,
      isBestSeller: form.isBestSeller,
    };

    setSaving(true);
    try {
      if (editing) {
        await api.put(`/products/${editing.id}`, payload);
        showToast('Product updated.');
      } else {
        await api.post('/products', payload);
        showToast('Product added to catalog.');
      }
      setModalOpen(false);
      await loadData();
      await refreshStore();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (p: Product) => {
    try {
      await api.patch(`/products/${p.id}/status`, { isActive: !p.isActive });
      showToast(p.isActive ? 'Product deactivated.' : 'Product activated.', 'info');
      await loadData();
      await refreshStore();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const handleDelete = (p: Product) => {
    setDeleteTarget(p);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/products/${deleteTarget.id}`);
      showToast('Product deleted.', 'info');
      setDeleteTarget(null);
      await loadData();
      await refreshStore();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const previewUrls = form.imagesText
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);

  return (
    <div className="space-y-6 animate-soft-enter">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#292521]">Products</h1>
          <p className="text-sm text-[#82776D] mt-1">Manage catalog pricing, stock, imagery, and featured flags.</p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-[#A65D43] text-white text-sm font-medium hover:bg-[#8C4B34] whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Add Product
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#82776D] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products by name, SKU, or tag..."
            className="w-full pl-9 pr-3 py-2 rounded-md bg-white border border-[#E6DDD1] text-sm focus:border-[#A65D43] focus:outline-none"
          />
        </div>
        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
          className="px-3 py-2 rounded-md bg-white border border-[#E6DDD1] text-sm focus:border-[#A65D43] focus:outline-none"
        >
          <option value="all">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          value={availFilter}
          onChange={(e) => setAvailFilter(e.target.value)}
          className="px-3 py-2 rounded-md bg-white border border-[#E6DDD1] text-sm focus:border-[#A65D43] focus:outline-none"
        >
          <option value="all">All Availability</option>
          <option value="in-stock">In Stock</option>
          <option value="out-of-stock">Out of Stock</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white border border-[#E6DDD1] rounded-lg overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-[#FAF7F2] border-b border-[#E6DDD1] text-xs text-[#82776D]">
            <tr>
              <th className="py-3 px-4 font-medium">Product</th>
              <th className="py-3 px-4 font-medium">SKU</th>
              <th className="py-3 px-4 font-medium">Category</th>
              <th className="py-3 px-4 font-medium text-right">Price</th>
              <th className="py-3 px-4 font-medium text-right">Stock</th>
              <th className="py-3 px-4 font-medium">Status</th>
              <th className="py-3 px-4 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0EAE1]">
            {loading ? (
              <tr>
                <td colSpan={7} className="py-10 text-center text-[#82776D]">
                  Loading products...
                </td>
              </tr>
            ) : products.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-10 text-center text-[#82776D]">
                  No products found.
                </td>
              </tr>
            ) : (
              products.map((p) => (
                <tr key={p.id} className="hover:bg-[#FAF7F2]">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3 min-w-[200px]">
                      <div className="w-12 h-9 rounded overflow-hidden bg-[#F2ECE3] shrink-0">
                        <SafeImage src={p.images[0] || ''} alt={p.name} className="w-full h-full object-cover" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium text-[#292521] truncate">{p.name}</p>
                        <p className="text-[11px] text-[#82776D]">
                          {[p.isFeatured ? 'Featured' : null, p.isBestSeller ? 'Best Seller' : null]
                            .filter(Boolean)
                            .join(' · ') || 'Standard'}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-[#665C52] whitespace-nowrap">{p.sku || '—'}</td>
                  <td className="py-3 px-4 text-[#665C52] whitespace-nowrap">{p.categoryName}</td>
                  <td className="py-3 px-4 text-right font-medium tabular-nums whitespace-nowrap">
                    {formatCurrency(p.price, settings.currency)}
                  </td>
                  <td className="py-3 px-4 text-right tabular-nums whitespace-nowrap">{p.stock}</td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleToggleActive(p)}
                      className={`text-xs font-medium underline decoration-dotted ${
                        p.isActive ? 'text-[#5A6B47]' : 'text-[#82776D]'
                      }`}
                    >
                      {p.isActive ? 'Active' : 'Inactive'}
                    </button>
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(p)}
                        aria-label={`Edit ${p.name}`}
                        className="p-2 text-[#665C52] hover:text-[#292521]"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(p)}
                        aria-label={`Delete ${p.name}`}
                        className="p-2 text-[#82776D] hover:text-[#A63D2A]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-[#E6DDD1] w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-[#E6DDD1]">
              <h2 className="font-display text-2xl font-semibold text-[#292521]">
                {editing ? 'Edit Product' : 'Add New Product'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className="text-[#82776D] hover:text-[#292521]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#665C52] mb-1">Product Name</label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full px-3 py-2 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm focus:border-[#A65D43] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#665C52] mb-1">Category</label>
                  <select
                    required
                    value={form.categoryId}
                    onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                    className="w-full px-3 py-2 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm focus:border-[#A65D43] focus:outline-none"
                  >
                    <option value="">Select category</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#665C52] mb-1">SKU (Optional)</label>
                  <input
                    type="text"
                    value={form.sku}
                    onChange={(e) => setForm({ ...form, sku: e.target.value })}
                    className="w-full px-3 py-2 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm font-mono focus:border-[#A65D43] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#665C52] mb-1">Price ({settings.currency})</label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="0.01"
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    className="w-full px-3 py-2 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm tabular-nums focus:border-[#A65D43] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#665C52] mb-1">Stock Quantity</label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="1"
                    value={form.stock}
                    onChange={(e) => setForm({ ...form, stock: e.target.value })}
                    className="w-full px-3 py-2 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm tabular-nums focus:border-[#A65D43] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#665C52] mb-1">Description</label>
                  <textarea
                    required
                    minLength={10}
                    rows={3}
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    className="w-full px-3 py-2 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm focus:border-[#A65D43] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#665C52] mb-1">Dimensions (Optional)</label>
                  <input
                    type="text"
                    value={form.dimensions}
                    onChange={(e) => setForm({ ...form, dimensions: e.target.value })}
                    className="w-full px-3 py-2 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm focus:border-[#A65D43] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#665C52] mb-1">Materials (Optional)</label>
                  <input
                    type="text"
                    value={form.materials}
                    onChange={(e) => setForm({ ...form, materials: e.target.value })}
                    className="w-full px-3 py-2 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm focus:border-[#A65D43] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-medium text-[#665C52]">
                      Image URLs (one per line)
                    </label>
                    <label
                      className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                        cloudinaryReady
                          ? 'text-[#A65D43] cursor-pointer hover:underline'
                          : 'text-[#82776D] cursor-not-allowed'
                      }`}
                      title={cloudinaryMsg}
                    >
                      <UploadCloud className="w-3.5 h-3.5" />
                      {uploading
                        ? 'Uploading...'
                        : cloudinaryReady
                        ? 'Upload via Cloudinary'
                        : 'Cloudinary not configured'}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        disabled={!cloudinaryReady || uploading}
                        onChange={handleFileUpload}
                      />
                    </label>
                  </div>
                  <textarea
                    required
                    rows={2}
                    value={form.imagesText}
                    onChange={(e) => setForm({ ...form, imagesText: e.target.value })}
                    placeholder="https://... or /src/assets/images/..."
                    className="w-full px-3 py-2 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-xs font-mono focus:border-[#A65D43] focus:outline-none"
                  />
                  {previewUrls.length > 0 && (
                    <div className="flex gap-2 mt-2 overflow-x-auto">
                      {previewUrls.slice(0, 4).map((u, idx) => (
                        <div key={idx} className="w-16 h-12 rounded border border-[#E6DDD1] overflow-hidden shrink-0">
                          <SafeImage src={u} alt={`Preview ${idx + 1}`} className="w-full h-full object-cover" />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#665C52] mb-1">Tags (comma-separated)</label>
                  <input
                    type="text"
                    value={form.tagsText}
                    onChange={(e) => setForm({ ...form, tagsText: e.target.value })}
                    placeholder="ceramic, vase, handmade, gift"
                    className="w-full px-3 py-2 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm focus:border-[#A65D43] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-5 pt-2 text-sm text-[#292521]">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isActive}
                    onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                    className="accent-[#A65D43]"
                  />
                  Active
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isAvailable}
                    onChange={(e) => setForm({ ...form, isAvailable: e.target.checked })}
                    className="accent-[#A65D43]"
                  />
                  Available for Purchase
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isFeatured}
                    onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })}
                    className="accent-[#A65D43]"
                  />
                  Featured
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isBestSeller}
                    onChange={(e) => setForm({ ...form, isBestSeller: e.target.checked })}
                    className="accent-[#A65D43]"
                  />
                  Best Seller
                </label>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-[#E6DDD1]">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-md border border-[#E6DDD1] text-sm text-[#292521]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-md bg-[#A65D43] text-white text-sm font-medium hover:bg-[#8C4B34] disabled:opacity-60"
                >
                  {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal (iframe-safe) */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-[#E6DDD1] w-full max-w-md p-6 space-y-4">
            <h2 className="font-display text-2xl font-semibold text-[#292521]">Delete “{deleteTarget.name}”</h2>
            <p className="text-sm text-[#665C52]">
              This removes the product from your catalog permanently. Existing orders retain their original purchase snapshots.
            </p>
            <div className="flex justify-end gap-2 pt-3 border-t border-[#E6DDD1]">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-md border border-[#E6DDD1] text-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                className="px-4 py-2 rounded-md bg-[#A63D2A] text-white text-sm font-medium"
              >
                Delete Product
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
