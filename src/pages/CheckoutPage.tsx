import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ArrowRight } from 'lucide-react';
import { api, getErrorMessage } from '../lib/api';
import { formatPKR } from '../lib/currency';
import { Order, PaymentMethod } from '../lib/types';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import { useToast } from '../context/ToastContext';

export function CheckoutPage() {
  const { items, subtotal, deliveryCharge, totalAmount, syncFromServer } = useCart();
  const { user } = useAuth();
  const { settings } = useStore();
  const { showToast } = useToast();

  useEffect(() => {
    void syncFromServer();
  }, [syncFromServer]);

  const [form, setForm] = useState({
    name: user?.name || '',
    email: user?.email || '',
    phone: user?.phone || '',
    address: user?.address?.street || '',
    city: user?.address?.city || '',
    postalCode: user?.address?.postalCode || '',
    instructions: '',
  });
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Cash on Delivery');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  useEffect(() => {
    if (!settings.manualPaymentEnabled && paymentMethod === 'Manual Bank Transfer') {
      setPaymentMethod('Cash on Delivery');
    }
  }, [settings.manualPaymentEnabled, paymentMethod]);

  useEffect(() => {
    if (!user) return;
    setForm((prev) => ({
      ...prev,
      name: prev.name || user.name || '',
      email: prev.email || user.email || '',
      phone: prev.phone || user.phone || '',
      address: prev.address || user.address?.street || '',
      city: prev.city || user.address?.city || '',
      postalCode: prev.postalCode || user.address?.postalCode || '',
    }));
  }, [user]);

  const hasStockIssue = items.some(
    (ci) => !ci.product.isAvailable || ci.product.stock <= 0 || ci.quantity > ci.product.stock
  );
  const belowMinimum = settings.minimumOrderAmount > 0 && subtotal < settings.minimumOrderAmount;

  if (confirmedOrder) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16 animate-soft-enter">
        <div className="bg-white border border-[#E6DDD1] rounded-xl p-8 space-y-6">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-6 h-6 text-[#A65D43] shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-medium tracking-wider text-[#A65D43]">Order Confirmed</p>
              <h1 className="font-display text-3xl font-semibold text-[#292521] mt-1">
                Thank you, {confirmedOrder.customerDetails.name}.
              </h1>
              <p className="text-sm text-[#665C52] mt-2">
                Your order <span className="font-mono font-semibold text-[#292521]">{confirmedOrder.orderNumber}</span> has been recorded. Save this number to track your parcel anytime.
              </p>
            </div>
          </div>

          {confirmedOrder.paymentMethod === 'Manual Bank Transfer' && settings.manualPaymentInstructions && (
            <div className="rounded-lg bg-[#FAF7F2] border border-[#E6DDD1] p-4 text-sm text-[#4C443C]">
              <p className="font-semibold text-[#292521] mb-1">Manual Payment Instructions</p>
              <p>{settings.manualPaymentInstructions}</p>
            </div>
          )}

          <div className="divide-y divide-[#F0EAE1] border-y border-[#E6DDD1]">
            {confirmedOrder.items.map((item) => (
              <div key={item.productId} className="py-3 flex justify-between text-sm">
                <span>
                  {item.name} <span className="text-[#82776D] tabular-nums">× {item.quantity}</span>
                </span>
                <span className="font-medium tabular-nums">
                  {formatPKR(item.lineTotal)}
                </span>
              </div>
            ))}
          </div>

          <dl className="space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-[#665C52]">Subtotal</dt>
              <dd className="tabular-nums">{formatPKR(confirmedOrder.subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#665C52]">Delivery</dt>
              <dd className="tabular-nums">
                {confirmedOrder.deliveryCharge === 0
                  ? 'Free'
                  : formatPKR(confirmedOrder.deliveryCharge)}
              </dd>
            </div>
            <div className="flex justify-between text-base font-semibold text-[#292521] pt-2 border-t border-[#E6DDD1]">
              <dt>Final Total</dt>
              <dd className="tabular-nums">{formatPKR(confirmedOrder.totalAmount)}</dd>
            </div>
          </dl>

          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              to="/my-orders"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[#A65D43] text-white text-sm font-medium hover:bg-[#8C4B34]"
            >
              View My Orders
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/products"
              className="inline-flex items-center px-5 py-2.5 rounded-md border border-[#E6DDD1] text-sm font-medium text-[#292521] hover:border-[#A65D43]"
            >
              Continue Shopping
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-24 text-center">
        <h1 className="font-display text-3xl font-semibold text-[#292521] mb-3">Nothing to Check Out</h1>
        <p className="text-sm text-[#665C52] mb-6">Add handmade pieces to your bag before placing an order.</p>
        <Link to="/products" className="px-5 py-2.5 rounded-md bg-[#A65D43] text-white text-sm font-medium">
          Browse Products
        </Link>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (hasStockIssue) {
      setError('Some items in your bag are unavailable or exceed stock. Please return to your bag to adjust.');
      return;
    }
    if (belowMinimum) {
      setError(`Minimum order subtotal is ${formatPKR(settings.minimumOrderAmount)}.`);
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      // Backend reads items exclusively from the authenticated user's database cart
      const res = await api.post('/orders', {
        customerDetails: form,
        paymentMethod,
      });
      setConfirmedOrder(res.data.order);
      await syncFromServer();
      showToast('Order submitted successfully.');
    } catch (err) {
      const msg = getErrorMessage(err);
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 animate-soft-enter">
      <div className="mb-8 pb-5 border-b border-[#E6DDD1] flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <h1 className="font-display text-4xl font-semibold text-[#292521]">Checkout</h1>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-7 space-y-8 bg-white border border-[#E6DDD1] rounded-xl p-6 sm:p-8">
          <div className="space-y-4">
            <h2 className="font-display text-2xl font-semibold text-[#292521]">Delivery Details</h2>

            {error && (
              <p className="text-sm text-[#A63D2A] bg-[#FDF4F2] border border-[#E7C2B9] rounded-md px-4 py-2.5">
                {error}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#665C52] mb-1.5">Full Name</label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm focus:border-[#A65D43] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#665C52] mb-1.5">Email Address</label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm focus:border-[#A65D43] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#665C52] mb-1.5">Phone Number</label>
              <input
                type="tel"
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm focus:border-[#A65D43] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#665C52] mb-1.5">Complete Street Address</label>
              <input
                type="text"
                required
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm focus:border-[#A65D43] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#665C52] mb-1.5">City</label>
                <input
                  type="text"
                  required
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm focus:border-[#A65D43] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#665C52] mb-1.5">Postal Code (Optional)</label>
                <input
                  type="text"
                  value={form.postalCode}
                  onChange={(e) => setForm({ ...form, postalCode: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm focus:border-[#A65D43] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#665C52] mb-1.5">
                Delivery or Personalization Notes (Optional)
              </label>
              <textarea
                rows={3}
                value={form.instructions}
                onChange={(e) => setForm({ ...form, instructions: e.target.value })}
                placeholder="Gate code, gift note, or monogram initials for customized items."
                className="w-full px-3.5 py-2.5 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm focus:border-[#A65D43] focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-3 pt-4 border-t border-[#E6DDD1]">
            <h2 className="font-display text-2xl font-semibold text-[#292521]">Payment Method</h2>
            <label className="flex items-start gap-3 p-4 rounded-lg border border-[#E6DDD1] cursor-pointer hover:border-[#A65D43]">
              <input
                type="radio"
                name="paymentMethod"
                checked={paymentMethod === 'Cash on Delivery'}
                onChange={() => setPaymentMethod('Cash on Delivery')}
                className="mt-1 accent-[#A65D43]"
              />
              <div>
                <p className="text-sm font-semibold text-[#292521]">Cash on Delivery</p>
                <p className="text-xs text-[#82776D] mt-0.5">Pay when your handmade parcel arrives at your door.</p>
              </div>
            </label>

            {settings.manualPaymentEnabled && (
              <label className="flex items-start gap-3 p-4 rounded-lg border border-[#E6DDD1] cursor-pointer hover:border-[#A65D43]">
                <input
                  type="radio"
                  name="paymentMethod"
                  checked={paymentMethod === 'Manual Bank Transfer'}
                  onChange={() => setPaymentMethod('Manual Bank Transfer')}
                  className="mt-1 accent-[#A65D43]"
                />
                <div>
                  <p className="text-sm font-semibold text-[#292521]">Manual Bank Transfer</p>
                  <p className="text-xs text-[#82776D] mt-0.5">
                    {settings.manualPaymentInstructions || 'Verified manually by the studio before dispatch.'}
                  </p>
                </div>
              </label>
            )}
          </div>
        </div>

        <aside className="lg:col-span-5 bg-white border border-[#E6DDD1] rounded-xl p-6 space-y-5 lg:sticky lg:top-24">
          <h2 className="font-display text-2xl font-semibold text-[#292521]">Order Items</h2>
          <div className="divide-y divide-[#F0EAE1] max-h-72 overflow-y-auto pr-1">
            {items.map((ci) => (
              <div key={ci.productId} className="py-3 flex justify-between gap-4 text-sm">
                <div className="min-w-0">
                  <p className="font-medium text-[#292521] truncate">{ci.product.name}</p>
                  <p className="text-xs text-[#82776D] tabular-nums">
                    {ci.quantity} × {formatPKR(ci.product.price)}
                  </p>
                </div>
                <p className="font-medium text-[#292521] tabular-nums shrink-0">
                  {formatPKR(ci.product.price * ci.quantity)}
                </p>
              </div>
            ))}
          </div>

          <dl className="space-y-2.5 text-sm border-t border-[#E6DDD1] pt-4">
            <div className="flex justify-between">
              <dt className="text-[#665C52]">Subtotal</dt>
              <dd className="tabular-nums">{formatPKR(subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#665C52]">Studio Delivery</dt>
              <dd className="tabular-nums">
                {deliveryCharge === 0 ? 'Free' : formatPKR(deliveryCharge)}
              </dd>
            </div>
            <div className="flex justify-between text-base font-semibold text-[#292521] pt-2 border-t border-[#E6DDD1]">
              <dt>Total Due</dt>
              <dd className="tabular-nums">{formatPKR(totalAmount)}</dd>
            </div>
          </dl>

          <p className="text-xs text-[#82776D]">
            All prices, stock levels, and delivery charges are recalculated and confirmed by the server in PKR when you submit your order.
          </p>

          {belowMinimum && (
            <p className="text-xs text-[#A63D2A] bg-[#FDF4F2] border border-[#E7C2B9] rounded-md px-3 py-2">
              Minimum order subtotal is {formatPKR(settings.minimumOrderAmount)}.
            </p>
          )}

          {hasStockIssue && (
            <p className="text-xs text-[#A63D2A] bg-[#FDF4F2] border border-[#E7C2B9] rounded-md px-3 py-2">
              Some items in your bag are out of stock or exceed availability.{' '}
              <Link to="/cart" className="underline font-medium">Review bag</Link>
            </p>
          )}

          <button
            type="submit"
            disabled={submitting || hasStockIssue || belowMinimum}
            className="w-full py-3 rounded-md bg-[#A65D43] text-white text-sm font-medium hover:bg-[#8C4B34] transition-colors disabled:opacity-60"
          >
            {submitting ? 'Placing Order...' : `Place Order (${formatPKR(totalAmount)})`}
          </button>
        </aside>
      </form>
    </div>
  );
}
