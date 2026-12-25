import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, X } from 'lucide-react';
import { api, getErrorMessage } from '../../lib/api';
import { Category } from '../../lib/types';
import { useStore } from '../../context/StoreContext';
import { useToast } from '../../context/ToastContext';
import { SafeImage } from '../../components/SafeImage';

export function AdminCategories() {
  const { refreshStore } = useStore();
  const { showToast } = useToast();

  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [form, setForm] = useState({ name: '', description: '', image: '', isActive: true });
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);
  const [reassignTo, setReassignTo] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/categories', { params: { includeInactive: 'true' } });
      setCategories(res.data?.categories || []);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setForm({ name: '', description: '', image: '', isActive: true });
    setModalOpen(true);
  };

  const openEdit = (cat: Category) => {
    setEditing(cat);
    setForm({
      name: cat.name,
      description: cat.description,
      image: cat.image,
      isActive: cat.isActive,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await api.put(`/categories/${editing.id}`, form);
        showToast('Category updated.');
      } else {
        await api.post('/categories', form);
        showToast('Category created.');
      }
      setModalOpen(false);
      await load();
      await refreshStore();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const initiateDelete = (cat: Category) => {
    setDeleteTarget(cat);
    const firstAlternative = categories.find((c) => c.id !== cat.id);
    setReassignTo(firstAlternative?.id || '');
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      const needsReassign = (deleteTarget.productCount || 0) > 0;
      await api.delete(`/categories/${deleteTarget.id}`, {
        params: needsReassign ? { reassignTo } : undefined,
      });
      showToast('Category removed.');
      setDeleteTarget(null);
      await load();
      await refreshStore();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  return (
    <div className="space-y-6 animate-soft-enter">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#292521]">Categories</h1>
          <p className="text-sm text-[#82776D] mt-1">Organize products with safe deletion and reassignment.</p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-[#A65D43] text-white text-sm font-medium hover:bg-[#8C4B34] self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Add Category
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {loading ? (
          <p className="text-sm text-[#82776D]">Loading categories...</p>
        ) : (
          categories.map((cat) => (
            <div key={cat.id} className="bg-white border border-[#E6DDD1] rounded-lg overflow-hidden flex flex-col">
              <div className="aspect-[16/9] bg-[#F2ECE3] overflow-hidden">
                <SafeImage src={cat.image} alt={cat.name} className="w-full h-full object-cover" />
              </div>
              <div className="p-5 flex-1 flex flex-col">
                <div className="flex items-start justify-between gap-2 mb-1">
                  <h2 className="font-display text-xl font-semibold text-[#292521]">{cat.name}</h2>
                  <span className={`text-xs font-medium ${cat.isActive ? 'text-[#5A6B47]' : 'text-[#82776D]'}`}>
                    {cat.isActive ? 'Active' : 'Inactive'}
                  </span>
                </div>
                <p className="text-xs text-[#82776D] mb-2 tabular-nums">
                  {cat.productCount ?? 0} linked products
                </p>
                <p className="text-sm text-[#665C52] leading-relaxed mb-4 flex-1">{cat.description}</p>
                <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#F0EAE1]">
                  <button
                    type="button"
                    onClick={() => openEdit(cat)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-[#E6DDD1] text-xs font-medium hover:border-[#A65D43]"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => initiateDelete(cat)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-[#E6DDD1] text-xs font-medium text-[#A63D2A] hover:border-[#A63D2A]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-[#E6DDD1] w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-semibold text-[#292521]">
                {editing ? 'Edit Category' : 'Add Category'}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)} className="text-[#82776D]">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#665C52] mb-1">Category Name</label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm focus:border-[#A65D43] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#665C52] mb-1">Description</label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm focus:border-[#A65D43] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#665C52] mb-1">Image URL</label>
                <input
                  type="text"
                  value={form.image}
                  onChange={(e) => setForm({ ...form, image: e.target.value })}
                  placeholder="/src/assets/images/..."
                  className="w-full px-3 py-2 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-xs font-mono focus:border-[#A65D43] focus:outline-none"
                />
              </div>
              <label className="inline-flex items-center gap-2 text-sm text-[#292521]">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                  className="accent-[#A65D43]"
                />
                Active in storefront
              </label>
              <div className="flex justify-end gap-2 pt-3 border-t border-[#E6DDD1]">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-md border border-[#E6DDD1] text-sm">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-md bg-[#A65D43] text-white text-sm font-medium hover:bg-[#8C4B34]"
                >
                  {saving ? 'Saving...' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Safe Delete / Reassign Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-[#E6DDD1] w-full max-w-md p-6 space-y-4">
            <h2 className="font-display text-2xl font-semibold text-[#292521]">Delete “{deleteTarget.name}”</h2>
            {(deleteTarget.productCount || 0) > 0 ? (
              <div className="space-y-3">
                <p className="text-sm text-[#665C52]">
                  This category still has <strong className="tabular-nums">{deleteTarget.productCount}</strong> linked product(s). Choose a category to safely reassign them before deletion:
                </p>
                <select
                  value={reassignTo}
                  onChange={(e) => setReassignTo(e.target.value)}
                  className="w-full px-3 py-2 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm"
                >
                  {categories
                    .filter((c) => c.id !== deleteTarget.id)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                </select>
              </div>
            ) : (
              <p className="text-sm text-[#665C52]">No products are assigned to this category. Confirm deletion?</p>
            )}
            <div className="flex justify-end gap-2 pt-3 border-t border-[#E6DDD1]">
              <button type="button" onClick={() => setDeleteTarget(null)} className="px-4 py-2 rounded-md border border-[#E6DDD1] text-sm">
                Cancel
              </button>
              <button
                type="button"
                disabled={(deleteTarget.productCount || 0) > 0 && !reassignTo}
                onClick={confirmDelete}
                className="px-4 py-2 rounded-md bg-[#A63D2A] text-white text-sm font-medium disabled:opacity-50"
              >
                Delete Category
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
