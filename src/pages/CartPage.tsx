import React, { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Minus, Plus, Trash2, ArrowRight } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useStore } from '../context/StoreContext';
import { formatPKR } from '../lib/currency';
import { SafeImage } from '../components/SafeImage';

export function CartPage() {
  const {
    items,
    loading,
    subtotal,
    deliveryCharge,
    totalAmount,
    updateQuantity,
    removeItem,
    clearCart,
    syncFromServer,
  } = useCart();
  const { settings } = useStore();
  const navigate = useNavigate();

  useEffect(() => {
    void syncFromServer();
  }, [syncFromServer]);

  const hasStockIssue = items.some(
    (entry) => !entry.product.isAvailable || entry.product.stock <= 0 || entry.quantity > entry.product.stock
  );
  const belowMinimum = settings.minimumOrderAmount > 0 && subtotal < settings.minimumOrderAmount;

  if (loading && items.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-24 text-center animate-soft-enter">
        <p className="text-sm text-[#665C52]">Loading your shopping bag...</p>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-24 text-center animate-soft-enter">
        <h1 className="font-display text-3xl font-semibold text-[#292521] mb-3">Your Bag Is Empty</h1>
        <p className="text-sm text-[#665C52] mb-7">
          Discover handmade stoneware, woven vessels, and curated gift crates in our studio catalog.
        </p>
        <Link
          to="/products"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-md bg-[#A65D43] text-white text-sm font-medium hover:bg-[#8C4B34] transition-colors"
        >
          Browse Collection
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 animate-soft-enter">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-8 pb-5 border-b border-[#E6DDD1]">
        <h1 className="font-display text-4xl font-semibold text-[#292521]">Shopping Bag</h1>
        <button
          type="button"
          onClick={() => void clearCart()}
          className="text-xs font-medium text-[#82776D] hover:text-[#A63D2A] transition-colors"
        >
          Clear Bag
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-8 divide-y divide-[#E6DDD1] bg-white border border-[#E6DDD1] rounded-xl overflow-hidden">
          {items.map((entry) => {
            const unavailable = !entry.product.isAvailable || entry.product.stock <= 0;
            const exceedsStock = !unavailable && entry.quantity > entry.product.stock;
            return (
              <div key={entry.productId} className="p-5 flex flex-col sm:flex-row gap-5 sm:items-center">
                <Link
                  to={`/products/${entry.product.slug}`}
                  className="w-full sm:w-28 aspect-[4/3] rounded-md overflow-hidden bg-[#F2ECE3] shrink-0"
                >
                  <SafeImage src={entry.product.image} alt={entry.product.name} className="w-full h-full object-cover" />
                </Link>

                <div className="flex-1 min-w-0 space-y-1">
                  <p className="text-xs text-[#82776D]">{entry.product.categoryName}</p>
                  <Link
                    to={`/products/${entry.product.slug}`}
                    className="font-display text-lg font-semibold text-[#292521] hover:text-[#A65D43] transition-colors block truncate"
                  >
                    {entry.product.name}
                  </Link>
                  <p className="text-sm text-[#665C52] tabular-nums">
                    {formatPKR(entry.product.price)} each
                  </p>
                  {unavailable && (
                    <p className="text-xs font-medium text-[#A63D2A]">
                      Currently out of stock — please remove to continue.
                    </p>
                  )}
                  {exceedsStock && (
                    <p className="text-xs font-medium text-[#A63D2A]">
                      Only {entry.product.stock} available in stock.
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-5">
                  <div className="inline-flex items-center rounded-md border border-[#E6DDD1] bg-[#FAF7F2]">
                    <button
                      type="button"
                      onClick={() => void updateQuantity(entry.productId, entry.quantity - 1)}
                      aria-label="Decrease quantity"
                      className="p-2 text-[#292521] hover:bg-[#EFE9E1]"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-9 text-center text-sm font-medium tabular-nums">{entry.quantity}</span>
                    <button
                      type="button"
                      disabled={unavailable || entry.quantity >= entry.product.stock}
                      onClick={() => void updateQuantity(entry.productId, entry.quantity + 1)}
                      aria-label="Increase quantity"
                      className="p-2 text-[#292521] disabled:opacity-40 hover:bg-[#EFE9E1]"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <p className="w-24 text-right text-sm font-semibold text-[#292521] tabular-nums">
                    {formatPKR(entry.product.price * entry.quantity)}
                  </p>

                  <button
                    type="button"
                    onClick={() => void removeItem(entry.productId)}
                    aria-label={`Remove ${entry.product.name}`}
                    className="p-2 text-[#82776D] hover:text-[#A63D2A] transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <aside className="lg:col-span-4 bg-white border border-[#E6DDD1] rounded-xl p-6 space-y-5 lg:sticky lg:top-24">
          <h2 className="font-display text-2xl font-semibold text-[#292521]">Order Summary</h2>
          <dl className="space-y-3 text-sm border-b border-[#E6DDD1] pb-4">
            <div className="flex justify-between">
              <dt className="text-[#665C52]">Subtotal</dt>
              <dd className="font-medium text-[#292521] tabular-nums">{formatPKR(subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#665C52]">Studio Delivery</dt>
              <dd className="font-medium text-[#292521] tabular-nums">
                {deliveryCharge === 0 ? 'Free' : formatPKR(deliveryCharge)}
              </dd>
            </div>
          </dl>
          <div className="flex justify-between items-baseline">
            <span className="text-sm font-semibold text-[#292521]">Estimated Total</span>
            <span className="text-xl font-semibold text-[#292521] tabular-nums">{formatPKR(totalAmount)}</span>
          </div>

          {settings.freeDeliveryThreshold > 0 && subtotal < settings.freeDeliveryThreshold && (
            <p className="text-xs text-[#82776D]">
              Add {formatPKR(settings.freeDeliveryThreshold - subtotal)} more for complimentary delivery.
            </p>
          )}

          {belowMinimum && (
            <p className="text-xs text-[#A63D2A] bg-[#FDF4F2] border border-[#E7C2B9] rounded-md px-3 py-2">
              Minimum order subtotal is {formatPKR(settings.minimumOrderAmount)}.
            </p>
          )}

          {hasStockIssue && (
            <p className="text-xs text-[#A63D2A] bg-[#FDF4F2] border border-[#E7C2B9] rounded-md px-3 py-2">
              Update or remove unavailable items before proceeding to checkout.
            </p>
          )}

          <button
            type="button"
            disabled={hasStockIssue || belowMinimum}
            onClick={() => navigate('/checkout')}
            className="w-full py-3 rounded-md bg-[#A65D43] text-white text-sm font-medium hover:bg-[#8C4B34] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Proceed to Checkout
          </button>

          <Link
            to="/products"
            className="block text-center text-xs font-medium text-[#665C52] hover:text-[#292521]"
          >
            Continue Shopping
          </Link>
        </aside>
      </div>
    </div>
  );
}
