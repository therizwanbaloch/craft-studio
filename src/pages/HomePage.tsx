import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { api, formatCurrency } from '../lib/api';
import { Product } from '../lib/types';
import { useStore } from '../context/StoreContext';
import { ProductCard } from '../components/ProductCard';
import { SafeImage } from '../components/SafeImage';

const CUSTOMER_NOTES = [
  {
    quote:
      'The amphora vase has a weight and matte speckle that catches morning light in our hallway. Packed completely without plastic wrap.',
    author: 'Nadia Rahman',
    city: 'Lahore',
  },
  {
    quote:
      'We ordered the framed plaster relief for the dining room. The oak joinery is crisp and the hand-troweled texture looks far richer in person.',
    author: 'Daniel Brooks',
    city: 'Karachi',
  },
  {
    quote:
      'Gifted the morning tea crate for a housewarming. Nothing felt mass-produced and the studio card inside was a thoughtful touch.',
    author: 'Amina Tariq',
    city: 'Islamabad',
  },
];

interface HeroSlide {
  id: string;
  image: string;
  title: string;
  subtitle: string;
  link: string;
  cta: string;
}

export function HomePage() {
  const { settings, categories } = useStore();
  const [featured, setFeatured] = useState<Product[]>([]);
  const [newArrivals, setNewArrivals] = useState<Product[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [activeSlide, setActiveSlide] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [featRes, newRes] = await Promise.all([
          api.get('/products', { params: { limit: 12, sort: 'newest' } }),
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

  const heroSlides: HeroSlide[] = useMemo(() => {
    const slides: HeroSlide[] = [
      {
        id: 'studio-hero',
        image: settings.heroImage,
        title: settings.studioName,
        subtitle: 'Wheel-thrown stoneware, handwoven natural fibres & small-run gifts',
        link: '/products',
        cta: 'Browse Catalog',
      },
    ];
    for (const p of featured.filter((item) => item.isFeatured && item.images[0]).slice(0, 3)) {
      slides.push({
        id: p.id,
        image: p.images[0],
        title: p.name,
        subtitle: formatCurrency(p.price, settings.currency),
        link: `/products/${p.slug}`,
        cta: 'View Piece',
      });
    }
    return slides;
  }, [featured, settings.currency, settings.heroImage, settings.studioName]);

  useEffect(() => {
    if (heroPaused || heroSlides.length <= 1) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % heroSlides.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [heroPaused, heroSlides.length]);

  const currentSlide = heroSlides[activeSlide % heroSlides.length] || heroSlides[0];

  const availableCategories = useMemo(() => {
    const slugs = new Set(featured.map((p) => p.categorySlug).filter(Boolean));
    return categories.filter((c) => slugs.has(c.slug)).slice(0, 5);
  }, [categories, featured]);

  const filteredProducts = useMemo(() => {
    const list =
      selectedCategory === 'all'
        ? featured
        : featured.filter((p) => p.categorySlug === selectedCategory);
    return list.slice(0, 6);
  }, [featured, selectedCategory]);

  return (
    <div className="animate-soft-enter">
      {/* Interactive Editorial Hero */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-14 lg:pt-12 lg:pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-center space-y-6 py-2">
            <h1 className="font-display text-[clamp(2.35rem,4.4vw,3.85rem)] font-semibold leading-[1.06] tracking-tight text-[#292521]">
              {settings.heroHeading}
            </h1>
            <p className="text-[15px] sm:text-base text-[#5E554B] leading-relaxed max-w-md">
              {settings.heroDescription}
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-1">
              <Link
                to="/products"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-sm bg-[#292521] text-white text-sm font-medium hover:bg-[#A65D43] transition-colors whitespace-nowrap shrink-0"
              >
                Shop Collection
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/about"
                className="inline-flex items-center px-1 py-2 text-sm font-medium text-[#292521] border-b border-[#292521]/40 hover:text-[#A65D43] hover:border-[#A65D43] transition-colors whitespace-nowrap shrink-0"
              >
                Our Workshop
              </Link>
            </div>
            <div className="pt-4 border-t border-[#E6DDD1] flex items-center gap-6 text-xs text-[#6B6157]">
              <span>
                Free delivery over{' '}
                <strong className="font-semibold text-[#292521] tabular-nums">
                  {formatCurrency(settings.freeDeliveryThreshold, settings.currency)}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>Cash on delivery available</span>
            </div>
          </div>

          <div
            className="lg:col-span-7 relative"
            onMouseEnter={() => setHeroPaused(true)}
            onMouseLeave={() => setHeroPaused(false)}
          >
            <div className="relative h-full min-h-[320px] sm:min-h-[420px] lg:min-h-[520px] rounded-sm overflow-hidden bg-[#EAE2D6]">
              {heroSlides.map((slide, idx) => (
                <div
                  key={slide.id}
                  className={`absolute inset-0 transition-opacity duration-500 ${
                    idx === activeSlide % heroSlides.length ? 'opacity-100 z-[1]' : 'opacity-0 z-0 pointer-events-none'
                  }`}
                >
                  <SafeImage
                    src={slide.image}
                    alt={slide.title}
                    fallbackTitle={slide.title}
                    className="w-full h-full object-cover"
                  />
                </div>
              ))}
              <div className="absolute inset-0 z-[2] bg-gradient-to-t from-[#1C1814]/80 via-[#1C1814]/15 to-transparent pointer-events-none" />

              {currentSlide && (
                <div className="absolute bottom-0 left-0 right-0 z-[3] p-5 sm:p-6 flex items-end justify-between gap-4">
                  <div className="text-white min-w-0">
                    <p className="font-display text-xl sm:text-2xl font-semibold leading-tight truncate">
                      {currentSlide.title}
                    </p>
                    <p className="text-xs sm:text-sm text-[#E9DDD0] mt-1 tabular-nums truncate">
                      {currentSlide.subtitle}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Link
                      to={currentSlide.link}
                      className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-sm bg-white text-[#292521] text-xs font-medium hover:bg-[#D8B99A] transition-colors whitespace-nowrap"
                    >
                      {currentSlide.cta}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>

                    {heroSlides.length > 1 && (
                      <div className="flex items-center gap-1 ml-1">
                        <button
                          type="button"
                          onClick={() => setActiveSlide((prev) => (prev - 1 + heroSlides.length) % heroSlides.length)}
                          aria-label="Previous featured slide"
                          className="w-8 h-8 rounded-sm bg-[#292521]/75 text-white hover:bg-[#A65D43] flex items-center justify-center transition-colors"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveSlide((prev) => (prev + 1) % heroSlides.length)}
                          aria-label="Next featured slide"
                          className="w-8 h-8 rounded-sm bg-[#292521]/75 text-white hover:bg-[#A65D43] flex items-center justify-center transition-colors"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {heroSlides.length > 1 && (
              <div className="flex items-center justify-end gap-2 mt-3" aria-label="Slide selector">
                {heroSlides.map((slide, idx) => (
                  <button
                    key={slide.id}
                    type="button"
                    onClick={() => setActiveSlide(idx)}
                    aria-label={`Show slide ${idx + 1}: ${slide.title}`}
                    className={`h-1 rounded-full transition-all ${
                      idx === activeSlide % heroSlides.length
                        ? 'w-7 bg-[#A65D43]'
                        : 'w-3 bg-[#D7CCC0] hover:bg-[#A65D43]/60'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Interactive Featured Collection with Live Category Tabs */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 border-t border-[#E6DDD1]">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-9">
          <div>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#292521]">
              Selected Works
            </h2>
            <p className="text-sm text-[#6B6157] mt-1.5">
              Hover or tap any piece to quick-view photos, stock counts, and sizing.
            </p>
          </div>

          <div className="flex items-center gap-1 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 ${
                selectedCategory === 'all'
                  ? 'bg-[#292521] text-white'
                  : 'text-[#6B6157] hover:text-[#292521] hover:bg-[#EFE8DE]'
              }`}
            >
              All Pieces
            </button>
            {availableCategories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.slug)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 ${
                  selectedCategory === cat.slug
                    ? 'bg-[#292521] text-white'
                    : 'text-[#6B6157] hover:text-[#292521] hover:bg-[#EFE8DE]'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            {[1, 2, 3].map((n) => (
              <div key={n} className="bg-white border-b border-[#E6DDD1] overflow-hidden animate-pulse">
                <div className="aspect-[4/3] bg-[#EFE9E1]" />
                <div className="py-4 px-2 space-y-3">
                  <div className="h-3 w-24 bg-[#EFE9E1]" />
                  <div className="h-5 w-3/4 bg-[#EFE9E1]" />
                  <div className="h-8 w-full bg-[#F5F0E8] mt-4" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <p className="text-sm text-[#82776D] py-6">No pieces available in this category yet.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-7 gap-y-10">
            {filteredProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}

        <div className="mt-12 text-center">
          <Link
            to={selectedCategory === 'all' ? '/products' : `/products?category=${selectedCategory}`}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-sm border border-[#292521] text-[#292521] text-sm font-medium hover:bg-[#292521] hover:text-white transition-colors"
          >
            Explore Full Store
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>

      {/* Deep Contrast Craft Band + New Arrivals */}
      <section className="bg-[#231F1B] text-[#F2ECE3] py-16 lg:py-20 my-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-5 space-y-5">
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-white leading-tight">
              Built in small batches, finished by hand.
            </h2>
            <p className="text-sm sm:text-base text-[#CFC4B6] leading-relaxed">
              {settings.aboutCraftsmanship ||
                'Every vessel, wall panel, and gift crate leaves our workbench individually wrapped in kraft paper and wood wool. Subtle shifts in glaze speckle and grain are part of each firing.'}
            </p>
            <div className="pt-3 grid grid-cols-2 gap-6 border-t border-[#3B352E]">
              <div>
                <p className="font-display text-2xl font-semibold text-white tabular-nums">Small-Run</p>
                <p className="text-xs text-[#B7AA9A] mt-1">No factory restocks</p>
              </div>
              <div>
                <p className="font-display text-2xl font-semibold text-white tabular-nums">Zero Plastic</p>
                <p className="text-xs text-[#B7AA9A] mt-1">Kraft & excelsior packing</p>
              </div>
            </div>
            <div className="pt-2">
              <Link
                to="/about"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#D8B99A] hover:text-white transition-colors"
              >
                Read how we work
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-3">
            <p className="text-xs font-medium tracking-wider text-[#D8B99A] mb-3">Latest from the bench</p>
            {newArrivals.slice(0, 3).map((item) => (
              <Link
                key={item.id}
                to={`/products/${item.slug}`}
                className="group flex items-center gap-4 p-3 rounded-sm bg-[#2D2823] border border-[#3E3730] hover:border-[#A65D43] transition-colors"
              >
                <div className="w-20 h-20 rounded-sm overflow-hidden bg-[#3B352E] shrink-0">
                  <SafeImage src={item.images[0] || ''} alt={item.name} className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-[#B7AA9A]">{item.categoryName}</p>
                  <p className="font-display text-lg font-semibold text-white truncate mt-0.5">
                    {item.name}
                  </p>
                  <p className="text-sm font-medium text-[#D8B99A] mt-1 tabular-nums">
                    {formatCurrency(item.price, settings.currency)}
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-[#B7AA9A] group-hover:text-white group-hover:translate-x-0.5 transition-all shrink-0 mr-2" />
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Shop by Category */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-9">
          <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#292521]">
            Shop by Category
          </h2>
          <Link
            to="/products?view=categories"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#A65D43] hover:text-[#292521] transition-colors whitespace-nowrap shrink-0"
          >
            All categories
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {categories.slice(0, 6).map((cat) => (
            <Link
              key={cat.id}
              to={`/products?category=${cat.slug}`}
              className="group relative aspect-[4/3] rounded-sm overflow-hidden bg-[#E9E0D4]"
            >
              <SafeImage
                src={cat.image}
                alt={cat.name}
                fallbackTitle={cat.name}
                className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.04]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#1E1A16]/80 via-[#1E1A16]/25 to-transparent" />
              <div className="absolute bottom-0 left-0 right-0 p-5 text-white flex items-end justify-between gap-3">
                <div>
                  <h3 className="font-display text-xl font-semibold leading-tight">{cat.name}</h3>
                  <p className="text-xs text-[#E5D9CA] mt-1 tabular-nums">
                    {cat.productCount ?? 0} {cat.productCount === 1 ? 'piece' : 'pieces'}
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-white/80 group-hover:translate-x-1 transition-transform shrink-0 mb-1" />
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Customer Notes */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 border-t border-[#E6DDD1]">
        <div className="mb-9">
          <h2 className="font-display text-3xl font-semibold text-[#292521]">From Customers</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {CUSTOMER_NOTES.map((item) => (
            <blockquote key={item.author} className="flex flex-col justify-between pb-6 border-b border-[#DED4C6]">
              <p className="text-[15px] text-[#3F3832] leading-relaxed mb-5">“{item.quote}”</p>
              <footer className="text-xs text-[#7B7066]">
                <span className="font-semibold text-[#292521]">{item.author}</span>
                <span aria-hidden="true"> · </span>
                <span>{item.city}</span>
              </footer>
            </blockquote>
          ))}
        </div>
      </section>
    </div>
  );
}
