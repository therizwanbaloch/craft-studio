import React from 'react';
import { Link } from 'react-router-dom';
import { Product } from '../lib/types';
import { formatCurrency } from '../lib/api';
import { useCart } from '../context/CartContext';
import { useStore } from '../context/StoreContext';
import { SafeImage } from './SafeImage';

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
  const { addToCart } = useCart();
  const { settings } = useStore();
  const available = product.isActive && product.isAvailable && product.stock > 0;

  return (
    <article className="group flex flex-col h-full bg-white border border-[#E6DDD1] rounded-lg overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <Link to={`/products/${product.slug}`} className="relative block aspect-[4/3] bg-[#F2ECE3] overflow-hidden">
        <SafeImage
          src={product.images[0] || ''}
          alt={product.name}
          fallbackTitle={product.name}
          className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
        />
      </Link>

      <div className="flex flex-col flex-1 p-5">
        <div className="flex items-center justify-between gap-2 text-xs text-[#82776D] mb-1.5">
          <span className="truncate">{product.categoryName || 'Handcrafted'}</span>
          <span className="shrink-0 tabular-nums">
            {available ? (product.stock <= 5 ? `Only ${product.stock} left` : 'In stock') : 'Unavailable'}
          </span>
        </div>

        <Link
          to={`/products/${product.slug}`}
          className="font-display text-lg font-semibold text-[#292521] leading-snug group-hover:text-[#A65D43] transition-colors line-clamp-2 mb-3"
        >
          {product.name}
        </Link>

        <div className="mt-auto pt-3 border-t border-[#F0EAE1] flex items-center justify-between gap-3">
          <span className="text-[15px] font-semibold text-[#292521] tabular-nums">
            {formatCurrency(product.price, settings.currency)}
          </span>
          <div className="flex items-center gap-3 shrink-0">
            <Link
              to={`/products/${product.slug}`}
              className="text-xs font-medium text-[#82776D] hover:text-[#292521] transition-colors whitespace-nowrap shrink-0"
            >
              Details
            </Link>
            <button
              type="button"
              disabled={!available}
              onClick={() => addToCart(product, 1)}
              className={`px-3.5 py-2 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                available
                  ? 'bg-[#A65D43] text-white hover:bg-[#8C4B34]'
                  : 'bg-[#EFE9E1] text-[#82776D] cursor-not-allowed'
              }`}
            >
              {available ? 'Add to Bag' : 'Sold Out'}
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
