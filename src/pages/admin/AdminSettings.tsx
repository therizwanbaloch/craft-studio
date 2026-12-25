import React, { useEffect, useState } from 'react';
import { api, getErrorMessage } from '../../lib/api';
import { StoreSettings } from '../../lib/types';
import { useStore } from '../../context/StoreContext';
import { useToast } from '../../context/ToastContext';

export function AdminSettings() {
  const { refreshStore } = useStore();
  const { showToast } = useToast();

  const [form, setForm] = useState<StoreSettings | null>(null);
  const [saving, setSaving] = useState(false);

  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [savingPwd, setSavingPwd] = useState(false);

  useEffect(() => {
    api
      .get('/admin/settings')
      .then((res) => setForm(res.data.settings))
      .catch((err) => showToast(getErrorMessage(err), 'error'));
  }, [showToast]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    const deliveryCharge = Number(form.deliveryCharge);
    const freeDeliveryThreshold = Number(form.freeDeliveryThreshold);
    const minimumOrderAmount = Number(form.minimumOrderAmount);
    const lowStockThreshold = Number(form.lowStockThreshold ?? 5);
    if (
      !Number.isFinite(deliveryCharge) || deliveryCharge < 0 ||
      !Number.isFinite(freeDeliveryThreshold) || freeDeliveryThreshold < 0 ||
      !Number.isFinite(minimumOrderAmount) || minimumOrderAmount < 0 ||
      !Number.isInteger(lowStockThreshold) || lowStockThreshold < 0
    ) {
      showToast('Delivery charges, thresholds, and minimum order amount must be non-negative.', 'error');
      return;
    }
    setSaving(true);
    try {
      const res = await api.put('/admin/settings', {
        ...form,
        currency: 'PKR',
        deliveryCharge,
        freeDeliveryThreshold,
        minimumOrderAmount,
        lowStockThreshold,
      });
      setForm(res.data.settings);
      await refreshStore();
      showToast('Store settings and content saved.');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handlePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (passwords.newPassword !== passwords.confirmPassword) {
      showToast('New passwords do not match.', 'error');
      return;
    }
    setSavingPwd(true);
    try {
      await api.put('/auth/change-password', {
        currentPassword: passwords.currentPassword,
        newPassword: passwords.newPassword,
      });
      setPasswords({ currentPassword: '', newPassword: '', confirmPassword: '' });
      showToast('Administrator password updated.');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setSavingPwd(false);
    }
  };

  if (!form) {
    return <p className="text-sm text-[#82776D]">Loading studio settings...</p>;
  }

  return (
    <div className="space-y-8 animate-soft-enter max-w-4xl">
      <div>
        <h1 className="font-display text-3xl font-semibold text-[#292521]">Settings & Content</h1>
        <p className="text-sm text-[#82776D] mt-1">
          Manage storefront copy, delivery rules, payment instructions, and administrator security.
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        <div className="bg-white border border-[#E6DDD1] rounded-xl p-6 space-y-4">
          <h2 className="font-display text-xl font-semibold text-[#292521]">Storefront Branding & Hero</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#665C52] mb-1">Studio Name</label>
              <input
                type="text"
                value={form.studioName}
                onChange={(e) => setForm({ ...form, studioName: e.target.value })}
                className="w-full px-3 py-2 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#665C52] mb-1">Hero Image URL</label>
              <input
                type="text"
                value={form.heroImage}
                onChange={(e) => setForm({ ...form, heroImage: e.target.value })}
                className="w-full px-3 py-2 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-xs font-mono"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#665C52] mb-1">Hero Heading</label>
              <input
                type="text"
                value={form.heroHeading}
                onChange={(e) => setForm({ ...form, heroHeading: e.target.value })}
                className="w-full px-3 py-2 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#665C52] mb-1">Hero Description</label>
              <textarea
                rows={2}
                value={form.heroDescription}
                onChange={(e) => setForm({ ...form, heroDescription: e.target.value })}
                className="w-full px-3 py-2 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm"
              />
            </div>
            <div className="sm:col-span-2 flex flex-col sm:flex-row sm:items-center gap-4">
              <input
                type="text"
                value={form.promoBannerText}
                onChange={(e) => setForm({ ...form, promoBannerText: e.target.value })}
                placeholder="Top announcement banner text"
                className="flex-1 px-3 py-2 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm"
              />
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#292521] whitespace-nowrap">
                <input
                  type="checkbox"
                  checked={form.promoBannerEnabled}
                  onChange={(e) => setForm({ ...form, promoBannerEnabled: e.target.checked })}
                  className="accent-[#A65D43]"
                />
                Show Banner
              </label>
            </div>
          </div>
        </div>

        <div className="bg-white border border-[#E6DDD1] rounded-xl p-6 space-y-4">
          <h2 className="font-display text-xl font-semibold text-[#292521]">About & Contact Details</h2>
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#665C52] mb-1">Studio Story</label>
              <textarea
                rows={3}
                value={form.aboutStory}
                onChange={(e) => setForm({ ...form, aboutStory: e.target.value })}
                className="w-full px-3 py-2 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#665C52] mb-1">Craftsmanship Philosophy</label>
              <textarea
                rows={2}
                value={form.aboutCraftsmanship}
                onChange={(e) => setForm({ ...form, aboutCraftsmanship: e.target.value })}
                className="w-full px-3 py-2 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <input
                type="email"
                placeholder="Public studio email (leave blank if unconfigured)"
                value={form.contactDetails.email}
                onChange={(e) =>
                  setForm({ ...form, contactDetails: { ...form.contactDetails, email: e.target.value } })
                }
                className="px-3 py-2 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm"
              />
              <input
                type="text"
                placeholder="Public studio phone"
                value={form.contactDetails.phone}
                onChange={(e) =>
                  setForm({ ...form, contactDetails: { ...form.contactDetails, phone: e.target.value } })
                }
                className="px-3 py-2 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm"
              />
              <input
                type="text"
                placeholder="Workshop address"
                value={form.contactDetails.address}
                onChange={(e) =>
                  setForm({ ...form, contactDetails: { ...form.contactDetails, address: e.target.value } })
                }
                className="px-3 py-2 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm"
              />
              <input
                type="text"
                placeholder="Studio hours"
                value={form.contactDetails.hours}
                onChange={(e) =>
                  setForm({ ...form, contactDetails: { ...form.contactDetails, hours: e.target.value } })
                }
                className="px-3 py-2 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm"
              />
            </div>
          </div>
        </div>

        <div className="bg-white border border-[#E6DDD1] rounded-xl p-6 space-y-4">
          <h2 className="font-display text-xl font-semibold text-[#292521]">Store Rules & Payments</h2>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#665C52] mb-1">Currency</label>
              <input
                type="text"
                readOnly
                value="PKR (Rs.)"
                aria-label="Store currency (locked to PKR)"
                className="w-full px-3 py-2 rounded-md border border-[#E6DDD1] bg-[#EFE9E1] text-[#665C52] text-sm font-mono cursor-not-allowed"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#665C52] mb-1">Delivery Charge</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.deliveryCharge}
                onChange={(e) => setForm({ ...form, deliveryCharge: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#665C52] mb-1">Free Delivery Over</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.freeDeliveryThreshold}
                onChange={(e) => setForm({ ...form, freeDeliveryThreshold: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#665C52] mb-1">Min Order Amount</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.minimumOrderAmount}
                onChange={(e) => setForm({ ...form, minimumOrderAmount: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#665C52] mb-1">Low-Stock Alert</label>
              <input
                type="number"
                min="0"
                step="1"
                value={form.lowStockThreshold ?? 5}
                onChange={(e) => setForm({ ...form, lowStockThreshold: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm tabular-nums"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-sm text-[#292521] pt-2">
            <input
              type="checkbox"
              checked={form.manualPaymentEnabled}
              onChange={(e) => setForm({ ...form, manualPaymentEnabled: e.target.checked })}
              className="accent-[#A65D43]"
            />
            Enable Manual Bank Transfer Confirmation at Checkout
          </label>
          <textarea
            rows={2}
            value={form.manualPaymentInstructions}
            onChange={(e) => setForm({ ...form, manualPaymentInstructions: e.target.value })}
            placeholder="Instructions displayed to customers who choose Manual Bank Transfer."
            className="w-full px-3 py-2 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm"
          />

          <div className="pt-2">
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 rounded-md bg-[#A65D43] text-white text-sm font-medium hover:bg-[#8C4B34] disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Settings & Content'}
            </button>
          </div>
        </div>
      </form>

      <form onSubmit={handlePassword} className="bg-white border border-[#E6DDD1] rounded-xl p-6 space-y-4">
        <h2 className="font-display text-xl font-semibold text-[#292521]">Change Admin Password</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <input
            type="password"
            required
            placeholder="Current password"
            value={passwords.currentPassword}
            onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })}
            className="px-3 py-2 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm"
          />
          <input
            type="password"
            required
            minLength={8}
            placeholder="New password"
            value={passwords.newPassword}
            onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })}
            className="px-3 py-2 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm"
          />
          <input
            type="password"
            required
            placeholder="Confirm new password"
            value={passwords.confirmPassword}
            onChange={(e) => setPasswords({ ...passwords, confirmPassword: e.target.value })}
            className="px-3 py-2 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm"
          />
        </div>
        <button
          type="submit"
          disabled={savingPwd}
          className="px-5 py-2.5 rounded-md bg-[#292521] text-white text-sm font-medium hover:bg-[#A65D43] disabled:opacity-60"
        >
          {savingPwd ? 'Updating...' : 'Update Admin Password'}
        </button>
      </form>
    </div>
  );
}
