import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Eye } from 'lucide-react';
import { Product } from '../lib/types';
import { formatCurrency } from '../lib/api';
import { useCart } from '../context/CartContext';
import { useStore } from '../context/StoreContext';
import { SafeImage } from './SafeImage';
import { ProductQuickView } from './ProductQuickView';

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
  const { addToCart } = useCart();
  const { settings } = useStore();
  const [adding, setAdding] = useState(false);
  const [justAdded, setJustAdded] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);

  const available = product.isActive && product.isAvailable && product.stock > 0;

  const handleAdd = async () => {
    if (!available || adding) return;
    setAdding(true);
    const ok = await addToCart(product, 1);
    setAdding(false);
    if (ok) {
      setJustAdded(true);
      setTimeout(() => setJustAdded(false), 1300);
    }
  };

  return (
    <>
      <article className="group flex flex-col h-full bg-white border-b border-[#DED4C6] transition-colors duration-200 hover:border-[#A65D43]">
        <div className="relative aspect-[4/3] bg-[#EFE9E0] overflow-hidden">
          <Link to={`/products/${product.slug}`} className="block w-full h-full">
            <SafeImage
              src={product.images[0] || ''}
              alt={product.name}
              fallbackTitle={product.name}
              className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.04]"
            />
          </Link>

          <button
            type="button"
            onClick={() => setQuickOpen(true)}
            aria-label={`Quick view ${product.name}`}
            className="absolute bottom-3 right-3 px-2.5 py-1.5 rounded-sm bg-[#FAF7F2]/95 text-[#292521] text-xs font-medium inline-flex items-center gap-1.5 shadow-sm opacity-100 sm:opacity-0 sm:translate-y-1 sm:group-hover:opacity-100 sm:group-hover:translate-y-0 focus-visible:opacity-100 focus-visible:translate-y-0 transition-all duration-200 hover:bg-[#292521] hover:text-white"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Quick View</span>
          </button>
        </div>

        <div className="flex flex-col flex-1 pt-4 pb-4 px-1 sm:px-2">
          <div className="flex items-center justify-between gap-2 text-xs text-[#82776D] mb-1">
            <span className="truncate">{product.categoryName || 'Handmade'}</span>
            <span aria-hidden="true" className="text-[#C7BBA9] hidden">·</span>
            <span className={`shrink-0 tabular-nums ${available && product.stock <= 5 ? 'text-[#A65D43] font-medium' : ''}`}>
              {available ? (product.stock <= 5 ? `${product.stock} left` : 'In stock') : 'Sold out'}
            </span>
          </div>

          <Link
            to={`/products/${product.slug}`}
            className="font-display text-[1.125rem] font-semibold text-[#292521] leading-snug group-hover:text-[#A65D43] transition-colors line-clamp-2 mb-3"
          >
            {product.name}
          </Link>

          <div className="mt-auto pt-3 flex items-center justify-between gap-3">
            <span className="text-[15px] font-semibold text-[#292521] tabular-nums">
              {formatCurrency(product.price, settings.currency)}
            </span>

            <button
              type="button"
              disabled={!available || adding}
              onClick={handleAdd}
              className={`px-3.5 py-2 rounded-sm text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                !available
                  ? 'bg-[#EFE9E1] text-[#82776D] cursor-not-allowed'
                  : justAdded
                    ? 'bg-[#2E5E4E] text-white'
                    : 'bg-[#292521] text-white hover:bg-[#A65D43]'
              }`}
            >
              {justAdded ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  Added
                </>
              ) : !available ? (
                'Sold Out'
              ) : adding ? (
                'Adding…'
              ) : (
                'Add to Bag'
              )}
            </button>
          </div>
        </div>
      </article>

      {quickOpen && <ProductQuickView product={product} onClose={() => setQuickOpen(false)} />}
    </>
  );
}
