import React, { useState } from 'react';
import { api, formatCurrency, formatDate, getErrorMessage } from '../lib/api';
import { Order } from '../lib/types';
import { useStore } from '../context/StoreContext';
import { OrderTracker } from '../components/OrderTracker';

export function TrackOrderPage() {
  const { settings } = useStore();
  const [orderNumber, setOrderNumber] = useState('');
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [order, setOrder] = useState<Order | null>(null);

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.post('/orders/track', { orderNumber, email });
      setOrder(res.data.order);
    } catch (err) {
      setOrder(null);
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-14 animate-soft-enter">
      <div className="mb-8">
        <p className="text-xs font-medium tracking-wider text-[#A65D43] mb-2">Order Status</p>
        <h1 className="font-display text-4xl font-semibold text-[#292521]">Track Your Order</h1>
        <p className="text-sm text-[#665C52] mt-2">
          Enter the unique order number from your confirmation receipt and the email address used at checkout.
        </p>
      </div>

      <form onSubmit={handleTrack} className="bg-white border border-[#E6DDD1] rounded-xl p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#665C52] mb-1.5">Order Number</label>
            <input
              type="text"
              required
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value)}
              placeholder="CCS-2026-1003"
              className="w-full px-3.5 py-2.5 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm font-mono focus:border-[#A65D43] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#665C52] mb-1.5">Email Address</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-3.5 py-2.5 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm focus:border-[#A65D43] focus:outline-none"
            />
          </div>
        </div>
        {error && <p className="text-sm text-[#A63D2A]">{error}</p>}
        <button
          type="submit"
          disabled={loading}
          className="px-6 py-2.5 rounded-md bg-[#A65D43] text-white text-sm font-medium hover:bg-[#8C4B34] transition-colors disabled:opacity-60"
        >
          {loading ? 'Looking up...' : 'Check Status'}
        </button>
      </form>

      {order && (
        <div className="mt-8 bg-white border border-[#E6DDD1] rounded-xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-[#E6DDD1]">
            <div>
              <p className="font-mono text-sm font-semibold text-[#292521]">{order.orderNumber}</p>
              <p className="text-xs text-[#82776D] mt-0.5">
                Placed {formatDate(order.createdAt)} · {order.paymentMethod}
              </p>
            </div>
            <p className="text-lg font-semibold text-[#292521] tabular-nums">
              {formatCurrency(order.totalAmount, settings.currency)}
            </p>
          </div>

          <OrderTracker currentStatus={order.orderStatus} history={order.statusHistory} />

          <div className="pt-4 border-t border-[#E6DDD1] space-y-3">
            {order.items.map((item) => (
              <div key={item.productId} className="flex items-center justify-between text-sm">
                <span className="text-[#292521]">
                  {item.name} <span className="text-[#82776D] tabular-nums">× {item.quantity}</span>
                </span>
                <span className="font-medium tabular-nums">
                  {formatCurrency(item.lineTotal, settings.currency)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
