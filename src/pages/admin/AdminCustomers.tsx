import React, { useCallback, useEffect, useState } from 'react';
import { Search, X } from 'lucide-react';
import { api, formatCurrency, formatDate, getErrorMessage } from '../../lib/api';
import { Order, User } from '../../lib/types';
import { useStore } from '../../context/StoreContext';
import { useToast } from '../../context/ToastContext';

export function AdminCustomers() {
  const { settings } = useStore();
  const { showToast } = useToast();

  const [customers, setCustomers] = useState<User[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<{ customer: User; orders: Order[] } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/admin/customers', {
        params: { search: search.trim() || undefined },
      });
      setCustomers(res.data?.customers || []);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [search, showToast]);

  useEffect(() => {
    const t = window.setTimeout(() => void load(), 150);
    return () => window.clearTimeout(t);
  }, [load]);

  const openCustomer = async (id: string) => {
    try {
      const res = await api.get(`/admin/customers/${id}`);
      setSelected(res.data);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const toggleActive = async (c: User) => {
    try {
      await api.patch(`/admin/customers/${c.id}/status`, { isActive: !c.isActive });
      showToast(c.isActive ? 'Customer account deactivated.' : 'Customer account reactivated.', 'info');
      await load();
      if (selected?.customer.id === c.id) {
        setSelected({ ...selected, customer: { ...selected.customer, isActive: !c.isActive } });
      }
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  return (
    <div className="space-y-6 animate-soft-enter">
      <div>
        <h1 className="font-display text-3xl font-semibold text-[#292521]">Customers</h1>
        <p className="text-sm text-[#82776D] mt-1">View registered customer profiles, contact details, and order histories.</p>
      </div>

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-[#82776D] absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name, email, or phone..."
          className="w-full pl-9 pr-3 py-2 rounded-md bg-white border border-[#E6DDD1] text-sm focus:border-[#A65D43] focus:outline-none"
        />
      </div>

      <div className="bg-white border border-[#E6DDD1] rounded-lg overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-[#FAF7F2] border-b border-[#E6DDD1] text-xs text-[#82776D]">
            <tr>
              <th className="py-3 px-4 font-medium">Customer</th>
              <th className="py-3 px-4 font-medium">Phone</th>
              <th className="py-3 px-4 font-medium text-right">Orders</th>
              <th className="py-3 px-4 font-medium text-right">Total Spent</th>
              <th className="py-3 px-4 font-medium">Joined</th>
              <th className="py-3 px-4 font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0EAE1]">
            {loading ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-[#82776D]">
                  Loading customers...
                </td>
              </tr>
            ) : customers.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-[#82776D]">
                  No customers found.
                </td>
              </tr>
            ) : (
              customers.map((c) => (
                <tr key={c.id} className="hover:bg-[#FAF7F2] cursor-pointer" onClick={() => openCustomer(c.id)}>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <p className="font-medium text-[#292521]">{c.name}</p>
                    <p className="text-xs text-[#82776D]">{c.email}</p>
                  </td>
                  <td className="py-3 px-4 text-xs text-[#665C52] whitespace-nowrap">{c.phone || '—'}</td>
                  <td className="py-3 px-4 text-right tabular-nums">{c.orderCount ?? 0}</td>
                  <td className="py-3 px-4 text-right font-medium tabular-nums whitespace-nowrap">
                    {formatCurrency(c.totalSpent ?? 0, settings.currency)}
                  </td>
                  <td className="py-3 px-4 text-xs text-[#665C52] whitespace-nowrap tabular-nums">
                    {formatDate(c.createdAt)}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => toggleActive(c)}
                      className={`text-xs font-medium underline decoration-dotted ${
                        c.isActive ? 'text-[#5A6B47]' : 'text-[#A63D2A]'
                      }`}
                    >
                      {c.isActive ? 'Active' : 'Inactive'}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-[#E6DDD1] w-full max-w-2xl max-h-[85vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-start justify-between pb-3 border-b border-[#E6DDD1]">
              <div>
                <h2 className="font-display text-2xl font-semibold text-[#292521]">{selected.customer.name}</h2>
                <p className="text-xs text-[#82776D]">
                  {selected.customer.email} · {selected.customer.phone || 'No phone on file'}
                </p>
              </div>
              <button type="button" onClick={() => setSelected(null)} className="text-[#82776D]">
                <X className="w-5 h-5" />
              </button>
            </div>

            {selected.customer.address?.street && (
              <div className="text-sm text-[#665C52]">
                <p className="text-xs font-medium text-[#82776D] mb-0.5">Saved Address</p>
                <p>
                  {selected.customer.address.street}, {selected.customer.address.city}{' '}
                  {selected.customer.address.postalCode} {selected.customer.address.country}
                </p>
              </div>
            )}

            <div>
              <h3 className="text-xs font-semibold text-[#82776D] mb-2">
                Order History ({selected.orders.length})
              </h3>
              <div className="divide-y divide-[#F0EAE1] border-t border-[#E6DDD1]">
                {selected.orders.map((o) => (
                  <div key={o.id} className="py-3 flex justify-between text-sm">
                    <div>
                      <p className="font-mono text-xs font-semibold text-[#292521]">{o.orderNumber}</p>
                      <p className="text-xs text-[#82776D] tabular-nums">
                        {formatDate(o.createdAt)} · {o.orderStatus}
                      </p>
                    </div>
                    <span className="font-semibold tabular-nums">
                      {formatCurrency(o.totalAmount, settings.currency)}
                    </span>
                  </div>
                ))}
                {selected.orders.length === 0 && (
                  <p className="py-6 text-sm text-[#82776D] text-center">No orders yet.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
