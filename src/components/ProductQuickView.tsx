import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { X, Minus, Plus, Check, ArrowRight } from 'lucide-react';
import { Product } from '../lib/types';
import { formatCurrency } from '../lib/api';
import { useCart } from '../context/CartContext';
import { useStore } from '../context/StoreContext';
import { SafeImage } from './SafeImage';

interface ProductQuickViewProps {
  product: Product | null;
  onClose: () => void;
}

export function ProductQuickView({ product, onClose }: ProductQuickViewProps) {
  const { addToCart } = useCart();
  const { settings } = useStore();
  const [selectedImg, setSelectedImg] = useState(0);
  const [qty, setQty] = useState(1);
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    setSelectedImg(0);
    setQty(1);
    setAdded(false);
  }, [product?.id]);

  useEffect(() => {
    if (!product) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [product, onClose]);

  if (!product) return null;

  const images = product.images.length > 0 ? product.images : [''];
  const available = product.isActive && product.isAvailable && product.stock > 0;
  const maxQty = Math.max(1, product.stock);

  const handleAdd = async () => {
    if (!available || adding) return;
    setAdding(true);
    const ok = await addToCart(product, qty);
    setAdding(false);
    if (ok) {
      setAdded(true);
      setTimeout(() => setAdded(false), 1400);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1E1A16]/55 backdrop-blur-[2px] animate-soft-enter"
      role="dialog"
      aria-modal="true"
      aria-label={`Quick view: ${product.name}`}
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-3xl bg-[#FAF7F2] border border-[#DFD5C7] rounded-sm overflow-hidden shadow-2xl grid grid-cols-1 md:grid-cols-12 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close quick view"
          className="absolute top-3 right-3 z-10 w-9 h-9 rounded-sm bg-white/90 text-[#292521] border border-[#E6DDD1] flex items-center justify-center hover:bg-[#292521] hover:text-white transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Gallery */}
        <div className="md:col-span-6 bg-[#EFE8DE] flex flex-col">
          <div className="aspect-[4/3] md:aspect-auto md:flex-1 min-h-[240px] relative overflow-hidden">
            <SafeImage
              src={images[selectedImg] || ''}
              alt={product.name}
              fallbackTitle={product.name}
              className="w-full h-full object-cover"
            />
          </div>
          {images.length > 1 && (
            <div className="flex gap-2 p-3 bg-[#F4EEE5] border-t border-[#E6DDD1] overflow-x-auto">
              {images.map((src, idx) => (
                <button
                  key={`${src}-${idx}`}
                  type="button"
                  onClick={() => setSelectedImg(idx)}
                  aria-label={`View image ${idx + 1}`}
                  className={`w-14 h-12 shrink-0 overflow-hidden rounded-sm border transition-all ${
                    idx === selectedImg
                      ? 'border-[#A65D43] opacity-100'
                      : 'border-transparent opacity-65 hover:opacity-100'
                  }`}
                >
                  <SafeImage src={src} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Details */}
        <div className="md:col-span-6 p-6 sm:p-7 flex flex-col">
          <div className="text-xs text-[#82776D] flex items-center gap-2 mb-2">
            <span>{product.categoryName || 'Handmade'}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {available ? (product.stock <= 5 ? `Only ${product.stock} left` : `${product.stock} in stock`) : 'Out of stock'}
            </span>
          </div>

          <h2 className="font-display text-2xl font-semibold text-[#292521] leading-tight">
            {product.name}
          </h2>

          <p className="text-lg font-semibold text-[#A65D43] mt-2 tabular-nums">
            {formatCurrency(product.price, settings.currency)}
          </p>

          <p className="text-sm text-[#595047] leading-relaxed mt-4 line-clamp-4">
            {product.description}
          </p>

          <div className="mt-auto pt-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="inline-flex items-center border border-[#D8CEBF] bg-white rounded-sm">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  disabled={!available || qty <= 1}
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  className="w-9 h-10 flex items-center justify-center text-[#292521] hover:bg-[#F3ECE3] disabled:opacity-40 transition-colors"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="w-9 text-center text-sm font-medium tabular-nums">{qty}</span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  disabled={!available || qty >= maxQty}
                  onClick={() => setQty((q) => Math.min(maxQty, q + 1))}
                  className="w-9 h-10 flex items-center justify-center text-[#292521] hover:bg-[#F3ECE3] disabled:opacity-40 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                disabled={!available || adding}
                onClick={handleAdd}
                className={`flex-1 h-10 px-5 rounded-sm text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
                  !available
                    ? 'bg-[#E8E0D5] text-[#82776D] cursor-not-allowed'
                    : added
                      ? 'bg-[#2E5E4E] text-white'
                      : 'bg-[#292521] text-white hover:bg-[#A65D43]'
                }`}
              >
                {added ? (
                  <>
                    <Check className="w-4 h-4" />
                    Added to Bag
                  </>
                ) : !available ? (
                  'Unavailable'
                ) : adding ? (
                  'Adding…'
                ) : (
                  'Add to Bag'
                )}
              </button>
            </div>

            <Link
              to={`/products/${product.slug}`}
              onClick={onClose}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#292521] border-b border-[#292521]/40 pb-0.5 hover:text-[#A65D43] hover:border-[#A65D43] transition-colors"
            >
              Full specifications & details
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
