import React, { useCallback, useEffect, useState } from 'react';
import { Search, X } from 'lucide-react';
import { api, formatCurrency, formatDate, formatDateTime, getErrorMessage } from '../../lib/api';
import { Order, OrderStatus, PaymentStatus } from '../../lib/types';
import { useStore } from '../../context/StoreContext';
import { useToast } from '../../context/ToastContext';
import { OrderTracker } from '../../components/OrderTracker';

const ORDER_STATUSES: OrderStatus[] = ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Completed', 'Cancelled'];
const PAYMENT_STATUSES: PaymentStatus[] = ['Unpaid', 'Pending Verification', 'Paid', 'Refunded'];

export function AdminOrders() {
  const { settings } = useStore();
  const { showToast } = useToast();

  const [orders, setOrders] = useState<Order[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Order | null>(null);
  const [nextStatus, setNextStatus] = useState<OrderStatus>('Pending');
  const [statusNote, setStatusNote] = useState('');
  const [updating, setUpdating] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/admin/orders', {
        params: {
          search: search.trim() || undefined,
          status: statusFilter !== 'all' ? statusFilter : undefined,
        },
      });
      setOrders(res.data?.orders || []);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, showToast]);

  useEffect(() => {
    const t = window.setTimeout(() => void load(), 150);
    return () => window.clearTimeout(t);
  }, [load]);

  const openOrder = (order: Order) => {
    setSelected(order);
    setNextStatus(order.orderStatus);
    setStatusNote('');
  };

  const handleUpdateStatus = async () => {
    if (!selected) return;
    setUpdating(true);
    try {
      const res = await api.patch(`/admin/orders/${selected.id}/status`, {
        status: nextStatus,
        note: statusNote,
      });
      setSelected(res.data.order);
      setStatusNote('');
      showToast(`Order status updated to ${nextStatus}.`);
      await load();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setUpdating(false);
    }
  };

  const handlePaymentStatus = async (paymentStatus: PaymentStatus) => {
    if (!selected) return;
    try {
      const res = await api.patch(`/admin/orders/${selected.id}/payment-status`, { paymentStatus });
      setSelected(res.data.order);
      showToast(`Payment status updated to ${paymentStatus}.`);
      await load();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  return (
    <div className="space-y-6 animate-soft-enter">
      <div>
        <h1 className="font-display text-3xl font-semibold text-[#292521]">Orders</h1>
        <p className="text-sm text-[#82776D] mt-1">
          Inspect delivery details, update order status history, and manage cancellations.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#82776D] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by order number, customer name, or email..."
            className="w-full pl-9 pr-3 py-2 rounded-md bg-white border border-[#E6DDD1] text-sm focus:border-[#A65D43] focus:outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-md bg-white border border-[#E6DDD1] text-sm focus:border-[#A65D43] focus:outline-none"
        >
          <option value="all">All Statuses</option>
          {ORDER_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      <div className="bg-white border border-[#E6DDD1] rounded-lg overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-[#FAF7F2] border-b border-[#E6DDD1] text-xs text-[#82776D]">
            <tr>
              <th className="py-3 px-4 font-medium">Order Number</th>
              <th className="py-3 px-4 font-medium">Date</th>
              <th className="py-3 px-4 font-medium">Customer</th>
              <th className="py-3 px-4 font-medium">Items</th>
              <th className="py-3 px-4 font-medium">Payment</th>
              <th className="py-3 px-4 font-medium">Status</th>
              <th className="py-3 px-4 font-medium text-right">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0EAE1]">
            {loading ? (
              <tr>
                <td colSpan={7} className="py-10 text-center text-[#82776D]">
                  Loading orders...
                </td>
              </tr>
            ) : orders.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-10 text-center text-[#82776D]">
                  No orders found.
                </td>
              </tr>
            ) : (
              orders.map((order) => (
                <tr
                  key={order.id}
                  onClick={() => openOrder(order)}
                  className="cursor-pointer hover:bg-[#FAF7F2] transition-colors"
                >
                  <td className="py-3 px-4 font-mono text-xs font-semibold text-[#292521] whitespace-nowrap">
                    {order.orderNumber}
                  </td>
                  <td className="py-3 px-4 text-xs text-[#665C52] whitespace-nowrap tabular-nums">
                    {formatDate(order.createdAt)}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <p className="font-medium text-[#292521]">{order.customerDetails.name}</p>
                    <p className="text-xs text-[#82776D]">{order.customerDetails.city}</p>
                  </td>
                  <td className="py-3 px-4 text-[#665C52] tabular-nums">{order.items.length}</td>
                  <td className="py-3 px-4 text-xs text-[#665C52] whitespace-nowrap">
                    {order.paymentMethod} · {order.paymentStatus}
                  </td>
                  <td className="py-3 px-4 text-xs font-semibold text-[#292521] whitespace-nowrap">
                    {order.orderStatus}
                  </td>
                  <td className="py-3 px-4 text-right font-semibold tabular-nums whitespace-nowrap">
                    {formatCurrency(order.totalAmount, settings.currency)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Order Detail Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-[#E6DDD1] w-full max-w-3xl max-h-[90vh] overflow-y-auto p-6 space-y-6">
            <div className="flex items-start justify-between pb-4 border-b border-[#E6DDD1]">
              <div>
                <p className="font-mono text-lg font-semibold text-[#292521]">{selected.orderNumber}</p>
                <p className="text-xs text-[#82776D]">
                  Placed {formatDateTime(selected.createdAt)} · {selected.paymentMethod}
                </p>
              </div>
              <button type="button" onClick={() => setSelected(null)} className="text-[#82776D] hover:text-[#292521]">
                <X className="w-5 h-5" />
              </button>
            </div>

            <OrderTracker currentStatus={selected.orderStatus} history={selected.statusHistory} />

            {/* Status Update Controls */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 rounded-lg bg-[#FAF7F2] border border-[#E6DDD1]">
              <div className="space-y-2">
                <label className="block text-xs font-medium text-[#665C52]">Update Order Status</label>
                <select
                  value={nextStatus}
                  onChange={(e) => setNextStatus(e.target.value as OrderStatus)}
                  className="w-full px-3 py-2 rounded-md border border-[#E6DDD1] bg-white text-sm"
                >
                  {ORDER_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={statusNote}
                  onChange={(e) => setStatusNote(e.target.value)}
                  placeholder="Optional note (e.g. tracking number or reason)"
                  className="w-full px-3 py-2 rounded-md border border-[#E6DDD1] bg-white text-xs"
                />
                <button
                  type="button"
                  disabled={updating || (nextStatus === selected.orderStatus && !statusNote.trim())}
                  onClick={handleUpdateStatus}
                  className="px-4 py-2 rounded-md bg-[#A65D43] text-white text-xs font-medium hover:bg-[#8C4B34] disabled:opacity-50"
                >
                  {updating ? 'Updating...' : 'Save Status Change'}
                </button>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-medium text-[#665C52]">Payment Status</label>
                <select
                  value={selected.paymentStatus}
                  onChange={(e) => handlePaymentStatus(e.target.value as PaymentStatus)}
                  className="w-full px-3 py-2 rounded-md border border-[#E6DDD1] bg-white text-sm"
                >
                  {PAYMENT_STATUSES.map((ps) => (
                    <option key={ps} value={ps}>
                      {ps}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-[#82776D] pt-1">
                  Cancelling restores quantities back into studio inventory. Reopening a cancelled order re-reserves stock if available.
                </p>
              </div>
            </div>

            {/* Customer & Items */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
              <div>
                <h3 className="text-xs font-semibold text-[#82776D] mb-2">Customer & Delivery</h3>
                <p className="font-semibold text-[#292521]">{selected.customerDetails.name}</p>
                <p className="text-[#665C52]">{selected.customerDetails.email}</p>
                <p className="text-[#665C52]">{selected.customerDetails.phone}</p>
                <p className="text-[#665C52] mt-1">{selected.customerDetails.address}</p>
                <p className="text-[#665C52]">
                  {selected.customerDetails.city} {selected.customerDetails.postalCode}
                </p>
                {selected.customerDetails.instructions && (
                  <p className="text-xs text-[#665C52] mt-2 italic">
                    Note: “{selected.customerDetails.instructions}”
                  </p>
                )}
              </div>

              <div>
                <h3 className="text-xs font-semibold text-[#82776D] mb-2">Ordered Items (Snapshot)</h3>
                <div className="divide-y divide-[#F0EAE1]">
                  {selected.items.map((item) => (
                    <div key={item.productId} className="py-2 flex justify-between gap-2">
                      <div>
                        <p className="font-medium text-[#292521]">{item.name}</p>
                        <p className="text-xs text-[#82776D] tabular-nums">
                          {item.quantity} × {formatCurrency(item.unitPrice, settings.currency)}
                        </p>
                      </div>
                      <p className="font-medium tabular-nums">
                        {formatCurrency(item.lineTotal, settings.currency)}
                      </p>
                    </div>
                  ))}
                </div>
                <div className="pt-2 mt-2 border-t border-[#E6DDD1] flex justify-between font-semibold text-[#292521]">
                  <span>Total Amount</span>
                  <span className="tabular-nums">{formatCurrency(selected.totalAmount, settings.currency)}</span>
                </div>
              </div>
            </div>

            {/* Status History */}
            <div>
              <h3 className="text-xs font-semibold text-[#82776D] mb-2">Status Change History</h3>
              <div className="space-y-2 border-t border-[#E6DDD1] pt-3">
                {selected.statusHistory.map((h, i) => (
                  <div key={i} className="flex flex-col sm:flex-row sm:items-center justify-between text-xs gap-1">
                    <div>
                      <span className="font-semibold text-[#292521]">{h.status}</span>
                      <span className="text-[#82776D]"> · {h.note}</span>
                    </div>
                    <span className="text-[#82776D] tabular-nums shrink-0">
                      {h.changedBy} · {formatDateTime(h.timestamp)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
