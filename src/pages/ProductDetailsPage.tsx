import React, { useEffect, useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Minus, Plus, ShoppingBag } from 'lucide-react';
import { api, formatCurrency } from '../lib/api';
import { Product } from '../lib/types';
import { useCart } from '../context/CartContext';
import { useStore } from '../context/StoreContext';
import { SafeImage } from '../components/SafeImage';
import { ProductCard } from '../components/ProductCard';

export function ProductDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const { settings } = useStore();

  const [product, setProduct] = useState<Product | null>(null);
  const [related, setRelated] = useState<Product[]>([]);
  const [activeImage, setActiveImage] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setNotFound(false);
    setActiveImage(0);
    setQuantity(1);

    async function load() {
      try {
        const res = await api.get(`/products/${id}`);
        if (!active) return;
        setProduct(res.data.product);
        setRelated(res.data.relatedProducts || []);
      } catch {
        if (active) setNotFound(true);
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 animate-pulse">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-7 aspect-[4/3] bg-[#EFE9E1] rounded-xl" />
          <div className="lg:col-span-5 space-y-4 py-4">
            <div className="h-4 w-28 bg-[#EFE9E1] rounded" />
            <div className="h-10 w-3/4 bg-[#EFE9E1] rounded" />
            <div className="h-6 w-24 bg-[#EFE9E1] rounded" />
            <div className="h-28 w-full bg-[#F5F0E8] rounded" />
          </div>
        </div>
      </div>
    );
  }

  if (notFound || !product) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-24 text-center">
        <h1 className="font-display text-3xl font-semibold text-[#292521] mb-3">Piece Not Found</h1>
        <p className="text-sm text-[#82776D] mb-6">This handmade item may have been archived or moved.</p>
        <Link to="/products" className="px-5 py-2.5 rounded-md bg-[#A65D43] text-white text-sm font-medium">
          Return to Catalog
        </Link>
      </div>
    );
  }

  const available = product.isActive && product.isAvailable && product.stock > 0;
  const images = product.images.length > 0 ? product.images : [''];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 animate-soft-enter">
      <button
        type="button"
        onClick={() => {
          if (window.history.length > 1) navigate(-1);
          else navigate('/products');
        }}
        className="inline-flex items-center gap-1.5 text-sm text-[#82776D] hover:text-[#292521] mb-8 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Back
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
        {/* Gallery */}
        <div className="lg:col-span-7 space-y-4">
          <div className="aspect-[4/3] rounded-xl overflow-hidden bg-[#F2ECE3] border border-[#E6DDD1]">
            <SafeImage
              src={images[activeImage] || ''}
              alt={product.name}
              fallbackTitle={product.name}
              className="w-full h-full object-cover"
            />
          </div>
          {images.length > 1 && (
            <div className="flex gap-3 overflow-x-auto pb-1">
              {images.map((img, idx) => (
                <button
                  key={`${img}-${idx}`}
                  type="button"
                  onClick={() => setActiveImage(idx)}
                  className={`w-24 aspect-[4/3] rounded-md overflow-hidden border transition-colors shrink-0 ${
                    idx === activeImage ? 'border-[#A65D43]' : 'border-[#E6DDD1] opacity-75 hover:opacity-100'
                  }`}
                >
                  <SafeImage src={img} alt={`${product.name} view ${idx + 1}`} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Contiguous Purchase Module */}
        <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-6">
          <div className="space-y-2 border-b border-[#E6DDD1] pb-5">
            <div className="flex items-center gap-2 text-xs text-[#82776D]">
              <Link to={`/products?category=${product.categorySlug || ''}`} className="hover:text-[#A65D43]">
                {product.categoryName || 'Handcrafted'}
              </Link>
              {product.sku && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{product.sku}</span>
                </>
              )}
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#292521] leading-tight">
              {product.name}
            </h1>
            <div className="flex items-baseline justify-between pt-2">
              <p className="text-2xl font-semibold text-[#292521] tabular-nums">
                {formatCurrency(product.price, settings.currency)}
              </p>
              <p className={`text-sm font-medium ${available ? 'text-[#5A6B47]' : 'text-[#A63D2A]'}`}>
                {available ? `${product.stock} in stock` : 'Currently unavailable'}
              </p>
            </div>
          </div>

          <p className="text-[15px] text-[#4C443C] leading-relaxed">{product.description}</p>

          {(product.dimensions || product.materials) && (
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-4 border-y border-[#E6DDD1] text-sm">
              {product.dimensions && (
                <div>
                  <dt className="text-xs text-[#82776D] mb-0.5">Dimensions</dt>
                  <dd className="text-[#292521] font-medium">{product.dimensions}</dd>
                </div>
              )}
              {product.materials && (
                <div>
                  <dt className="text-xs text-[#82776D] mb-0.5">Materials</dt>
                  <dd className="text-[#292521] font-medium">{product.materials}</dd>
                </div>
              )}
            </dl>
          )}

          {/* Quantity & Add to Bag */}
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <div className="inline-flex items-center rounded-md border border-[#E6DDD1] bg-white">
                <button
                  type="button"
                  disabled={!available || quantity <= 1}
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="p-3 text-[#292521] disabled:opacity-40 hover:bg-[#FAF7F2]"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="w-12 text-center text-sm font-medium tabular-nums">{quantity}</span>
                <button
                  type="button"
                  disabled={!available || quantity >= product.stock}
                  onClick={() => setQuantity((q) => Math.min(product.stock, q + 1))}
                  aria-label="Increase quantity"
                  className="p-3 text-[#292521] disabled:opacity-40 hover:bg-[#FAF7F2]"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                disabled={!available}
                onClick={() => addToCart(product, quantity)}
                className={`flex-1 inline-flex items-center justify-center gap-2 py-3 px-6 rounded-md text-sm font-medium transition-colors ${
                  available
                    ? 'bg-[#A65D43] text-white hover:bg-[#8C4B34]'
                    : 'bg-[#EAE3D9] text-[#82776D] cursor-not-allowed'
                }`}
              >
                <ShoppingBag className="w-4 h-4" />
                {available ? 'Add to Bag' : 'Out of Stock'}
              </button>
            </div>

            <p className="text-xs text-[#82776D]">
              {settings.freeDeliveryThreshold > 0
                ? `Free studio delivery on orders over ${formatCurrency(settings.freeDeliveryThreshold, settings.currency)}.`
                : `Flat studio delivery: ${formatCurrency(settings.deliveryCharge, settings.currency)}.`}
            </p>
          </div>
        </div>
      </div>

      {/* Related Products */}
      {related.length > 0 && (
        <section className="mt-20 pt-12 border-t border-[#E6DDD1]">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#292521] mb-8">
            You May Also Appreciate
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            {related.slice(0, 3).map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
