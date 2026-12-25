import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { api, formatCurrency } from '../lib/api';
import { Product } from '../lib/types';
import { useStore } from '../context/StoreContext';
import { ProductCard } from '../components/ProductCard';
import { SafeImage } from '../components/SafeImage';

const DEMO_NOTES = [
  {
    quote:
      'The amphora vase carries a quiet texture that catches morning light beautifully. Packaging arrived completely zero-plastic and thoughtful.',
    author: 'Nadia Rahman',
    location: 'Portland · Sample Review',
  },
  {
    quote:
      'Ordered the framed plaster relief for our living room wall. The warm oak mitered frame and hand-troweled clay finish exceeded expectations.',
    author: 'Daniel Brooks',
    location: 'Seattle · Sample Review',
  },
  {
    quote:
      'The Quiet Morning gift crate felt deeply personal without ever feeling fussy. Every piece inside has real weight and craftsmanship.',
    author: 'Claire Bennett',
    location: 'Austin · Sample Review',
  },
];

export function HomePage() {
  const { settings, categories } = useStore();
  const [featured, setFeatured] = useState<Product[]>([]);
  const [newArrivals, setNewArrivals] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [featRes, newRes] = await Promise.all([
          api.get('/products', { params: { featured: 'true', limit: 6 } }),
          api.get('/products', { params: { sort: 'newest', limit: 3 } }),
        ]);
        if (!active) return;
        setFeatured(featRes.data?.products || []);
        setNewArrivals(newRes.data?.products || []);
      } catch {
        // Keep empty gracefully
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="animate-soft-enter">
      {/* Editorial Hero Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-16 lg:pt-14 lg:pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-center space-y-6 py-4">
            <p className="text-xs font-medium tracking-wider text-[#A65D43]">
              Handmade Ceramics · Textiles · Gift Editions
            </p>
            <h1 className="font-display text-[clamp(2.25rem,4.2vw,3.75rem)] font-semibold leading-[1.08] tracking-tight text-[#292521]">
              {settings.heroHeading}
            </h1>
            <p className="text-base text-[#665C52] leading-relaxed max-w-md">
              {settings.heroDescription}
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link
                to="/products"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-md bg-[#A65D43] text-white text-sm font-medium hover:bg-[#8C4B34] transition-colors whitespace-nowrap shrink-0"
              >
                Shop Collection
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/about"
                className="inline-flex items-center px-4 py-3 text-sm font-medium text-[#292521] hover:text-[#A65D43] transition-colors whitespace-nowrap shrink-0"
              >
                Our Studio Story
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="relative h-full min-h-[300px] sm:min-h-[420px] lg:min-h-[500px] rounded-xl overflow-hidden bg-[#EDE5D9]">
              <SafeImage
                src={settings.heroImage}
                alt="Creative Craft Studio handmade ceramics and linens on wooden worktable"
                fallbackTitle={settings.studioName}
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Featured Collection */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 border-t border-[#E6DDD1]">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-xs font-medium tracking-wider text-[#82776D] mb-2">Curated Release</p>
            <h2 className="font-display text-3xl font-semibold text-[#292521]">Featured Pieces</h2>
          </div>
          <Link
            to="/products"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#A65D43] hover:text-[#8C4B34] transition-colors whitespace-nowrap shrink-0"
          >
            View all products
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            {[1, 2, 3].map((n) => (
              <div key={n} className="bg-white border border-[#E6DDD1] rounded-lg overflow-hidden animate-pulse">
                <div className="aspect-[4/3] bg-[#EFE9E1]" />
                <div className="p-5 space-y-3">
                  <div className="h-3 w-24 bg-[#EFE9E1] rounded" />
                  <div className="h-5 w-3/4 bg-[#EFE9E1] rounded" />
                  <div className="h-8 w-full bg-[#F5F0E8] rounded mt-4" />
                </div>
              </div>
            ))}
          </div>
        ) : featured.length === 0 ? (
          <p className="text-sm text-[#82776D]">No featured pieces available right now.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            {featured.slice(0, 6).map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>

      {/* Shop by Category */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 border-t border-[#E6DDD1]">
        <div className="mb-10">
          <p className="text-xs font-medium tracking-wider text-[#82776D] mb-2">Explore by Craft</p>
          <h2 className="font-display text-3xl font-semibold text-[#292521]">Shop by Category</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {categories.slice(0, 6).map((cat) => (
            <Link
              key={cat.id}
              to={`/products?category=${cat.slug}`}
              className="group relative aspect-[4/3] rounded-lg overflow-hidden bg-[#E9E0D4]"
            >
              <SafeImage
                src={cat.image}
                alt={cat.name}
                fallbackTitle={cat.name}
                className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.04]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#1E1A16]/80 via-[#1E1A16]/25 to-transparent" />
              <div className="absolute bottom-0 left-0 right-0 p-5 text-white">
                <h3 className="font-display text-xl font-semibold leading-tight">{cat.name}</h3>
                <p className="text-xs text-[#E5D9CA] mt-1 tabular-nums">
                  {cat.productCount ?? 0} {cat.productCount === 1 ? 'piece' : 'pieces'}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Craftsmanship Story & New Arrivals */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 border-t border-[#E6DDD1]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-5">
            <p className="text-xs font-medium tracking-wider text-[#A65D43]">Craftsmanship Philosophy</p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#292521] leading-tight">
              Natural materials, small studio firings, honest finishes.
            </h2>
            <p className="text-base text-[#665C52] leading-relaxed">
              {settings.aboutCraftsmanship ||
                'Every vessel, relief panel, and gift box leaves our workbenches in small numbered batches. Minor variations in glaze speckle and weave tension are the quiet signature of handmade craft.'}
            </p>
            <div className="pt-2 flex flex-wrap gap-6 text-sm text-[#292521]">
              <div>
                <p className="font-display text-2xl font-semibold tabular-nums">100%</p>
                <p className="text-xs text-[#82776D] mt-0.5">Small-batch studio made</p>
              </div>
              <div className="h-10 w-px bg-[#E6DDD1]" aria-hidden="true" />
              <div>
                <p className="font-display text-2xl font-semibold tabular-nums">Plastic-Free</p>
                <p className="text-xs text-[#82776D] mt-0.5">Kraft & wood excelsior wrapping</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-5">
              {newArrivals.slice(0, 3).map((item) => (
                <Link
                  key={item.id}
                  to={`/products/${item.slug}`}
                  className="flex items-center gap-4 p-3 rounded-lg bg-white border border-[#E6DDD1] hover:border-[#D8B99A] transition-colors"
                >
                  <div className="w-20 h-20 rounded-md overflow-hidden bg-[#F2ECE3] shrink-0">
                    <SafeImage src={item.images[0] || ''} alt={item.name} className="w-full h-full object-cover" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-[#82776D]">New Arrival · {item.categoryName}</p>
                    <p className="font-display text-base font-semibold text-[#292521] truncate mt-0.5">
                      {item.name}
                    </p>
                    <p className="text-sm font-medium text-[#A65D43] mt-1 tabular-nums">
                      {formatCurrency(item.price, settings.currency)}
                    </p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#82776D] shrink-0 mr-2" />
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Clearly Marked Sample Testimonials */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 border-t border-[#E6DDD1]">
        <div className="mb-10 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <p className="text-xs font-medium tracking-wider text-[#82776D] mb-2">Collector Notes</p>
            <h2 className="font-display text-3xl font-semibold text-[#292521]">In Their Homes</h2>
          </div>
          <p className="text-xs text-[#82776D]">Sample storefront entries shown for preview</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {DEMO_NOTES.map((item) => (
            <blockquote key={item.author} className="flex flex-col justify-between bg-white border border-[#E6DDD1] rounded-lg p-6">
              <p className="text-sm text-[#3F3832] leading-relaxed mb-6">“{item.quote}”</p>
              <footer className="text-xs text-[#82776D]">
                <span className="font-semibold text-[#292521]">{item.author}</span>
                <span aria-hidden="true"> · </span>
                <span>{item.location}</span>
              </footer>
            </blockquote>
          ))}
        </div>
      </section>
    </div>
  );
}
