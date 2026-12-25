import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, X, ChevronLeft, ChevronRight } from 'lucide-react';
import { api } from '../lib/api';
import { Product } from '../lib/types';
import { useStore } from '../context/StoreContext';
import { ProductCard } from '../components/ProductCard';
import { SafeImage } from '../components/SafeImage';

export function ProductsPage() {
  const { categories, settings } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();

  const viewMode = searchParams.get('view') === 'categories' ? 'categories' : 'products';
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [category, setCategory] = useState(searchParams.get('category') || 'all');
  const [availability, setAvailability] = useState(searchParams.get('availability') || 'all');
  const [sort, setSort] = useState(searchParams.get('sort') || 'newest');
  const [minPrice, setMinPrice] = useState(searchParams.get('minPrice') || '');
  const [maxPrice, setMaxPrice] = useState(searchParams.get('maxPrice') || '');
  const [page, setPage] = useState(Number(searchParams.get('page')) || 1);
  const [showFilters, setShowFilters] = useState(false);

  const [products, setProducts] = useState<Product[]>([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 9, totalPages: 1 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const paramCat = searchParams.get('category') || 'all';
    const paramSort = searchParams.get('sort') || 'newest';
    const paramPage = Math.max(1, Number(searchParams.get('page')) || 1);
    setCategory(paramCat);
    setSort(paramSort);
    setPage(paramPage);
  }, [searchParams]);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string | number> = {
        sort,
        page,
        limit: 9,
      };
      if (search.trim()) params.search = search.trim();
      if (category !== 'all') params.category = category;
      if (availability !== 'all') params.availability = availability;
      if (minPrice.trim()) params.minPrice = minPrice.trim();
      if (maxPrice.trim()) params.maxPrice = maxPrice.trim();
      if (searchParams.get('featured') === 'true') params.featured = 'true';
      if (searchParams.get('bestSeller') === 'true') params.bestSeller = 'true';

      const res = await api.get('/products', { params });
      setProducts(res.data?.products || []);
      if (res.data?.pagination) setPagination(res.data.pagination);
    } catch {
      setProducts([]);
    } finally {
      setLoading(false);
    }
  }, [search, category, availability, sort, minPrice, maxPrice, page, searchParams]);

  useEffect(() => {
    if (viewMode === 'products') {
      const timer = window.setTimeout(() => {
        void fetchProducts();
      }, 180);
      return () => window.clearTimeout(timer);
    }
  }, [fetchProducts, viewMode]);

  const clearFilters = () => {
    setSearch('');
    setCategory('all');
    setAvailability('all');
    setSort('newest');
    setMinPrice('');
    setMaxPrice('');
    setPage(1);
    setSearchParams({});
  };

  if (viewMode === 'categories') {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 animate-soft-enter">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10 pb-6 border-b border-[#E6DDD1]">
          <div>
            <p className="text-xs font-medium tracking-wider text-[#82776D] mb-2">Directory</p>
            <h1 className="font-display text-4xl font-semibold text-[#292521]">Craft Categories</h1>
          </div>
          <Link
            to="/products"
            className="text-sm font-medium text-[#A65D43] hover:text-[#8C4B34] transition-colors whitespace-nowrap"
          >
            Browse all products
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
          {categories.map((cat) => (
            <Link
              key={cat.id}
              to={`/products?category=${cat.slug}`}
              className="group bg-white border border-[#E6DDD1] rounded-lg overflow-hidden hover:-translate-y-0.5 hover:shadow-md transition-all"
            >
              <div className="aspect-[4/3] bg-[#F2ECE3] overflow-hidden">
                <SafeImage
                  src={cat.image}
                  alt={cat.name}
                  fallbackTitle={cat.name}
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                />
              </div>
              <div className="p-5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-xl font-semibold text-[#292521] group-hover:text-[#A65D43] transition-colors">
                    {cat.name}
                  </h2>
                  <span className="text-xs text-[#82776D] tabular-nums shrink-0">
                    {cat.productCount ?? 0} items
                  </span>
                </div>
                <p className="text-sm text-[#665C52] leading-relaxed">{cat.description}</p>
              </div>
            </Link>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 animate-soft-enter">
      <div className="mb-8 pb-6 border-b border-[#E6DDD1] flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium tracking-wider text-[#82776D] mb-2">Studio Catalog</p>
          <h1 className="font-display text-4xl font-semibold text-[#292521]">
            {category !== 'all'
              ? categories.find((c) => c.slug === category || c.id === category)?.name || 'Collection'
              : searchParams.get('featured') === 'true'
              ? 'Featured Pieces'
              : searchParams.get('bestSeller') === 'true'
              ? 'Best Sellers'
              : 'All Handmade Goods'}
          </h1>
        </div>
        <p className="text-sm text-[#82776D] tabular-nums">
          {pagination.total} {pagination.total === 1 ? 'piece' : 'pieces'}
        </p>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="flex flex-col lg:flex-row gap-3 mb-6">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#82776D] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by product name, material, SKU, or keyword..."
            className="w-full pl-10 pr-9 py-2.5 rounded-md bg-white border border-[#E6DDD1] text-sm text-[#292521] placeholder-[#9B9085] focus:border-[#A65D43] focus:outline-none"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#82776D] hover:text-[#292521]"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={category}
            onChange={(e) => {
              const nextCat = e.target.value;
              setCategory(nextCat);
              setPage(1);
              const nextParams = new URLSearchParams(searchParams);
              if (nextCat === 'all') nextParams.delete('category');
              else nextParams.set('category', nextCat);
              nextParams.delete('page');
              setSearchParams(nextParams, { replace: true });
            }}
            aria-label="Filter by category"
            className="px-3.5 py-2.5 rounded-md bg-white border border-[#E6DDD1] text-sm text-[#292521] focus:border-[#A65D43] focus:outline-none"
          >
            <option value="all">All Categories</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.slug}>
                {cat.name}
              </option>
            ))}
          </select>

          <select
            value={sort}
            onChange={(e) => {
              const nextSort = e.target.value;
              setSort(nextSort);
              setPage(1);
              const nextParams = new URLSearchParams(searchParams);
              if (nextSort === 'newest') nextParams.delete('sort');
              else nextParams.set('sort', nextSort);
              nextParams.delete('page');
              setSearchParams(nextParams, { replace: true });
            }}
            aria-label="Sort products"
            className="px-3.5 py-2.5 rounded-md bg-white border border-[#E6DDD1] text-sm text-[#292521] focus:border-[#A65D43] focus:outline-none"
          >
            <option value="newest">Newest Arrivals</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
            <option value="name-asc">Name: A to Z</option>
          </select>

          <button
            type="button"
            onClick={() => setShowFilters((s) => !s)}
            className={`inline-flex items-center gap-2 px-3.5 py-2.5 rounded-md border text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
              showFilters
                ? 'bg-[#292521] text-white border-[#292521]'
                : 'bg-white text-[#292521] border-[#E6DDD1] hover:border-[#A65D43]'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" />
            Filters
          </button>
        </div>
      </div>

      {/* Expandable Filter Panel */}
      {showFilters && (
        <div className="mb-8 p-5 rounded-lg bg-white border border-[#E6DDD1] grid grid-cols-1 sm:grid-cols-4 gap-4 items-end">
          <div>
            <label className="block text-xs font-medium text-[#82776D] mb-1.5">Availability</label>
            <select
              value={availability}
              onChange={(e) => {
                setAvailability(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-2 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm focus:border-[#A65D43] focus:outline-none"
            >
              <option value="all">All Items</option>
              <option value="in-stock">In Stock Only</option>
              <option value="out-of-stock">Out of Stock</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#82776D] mb-1.5">Min Price ({settings.currency})</label>
            <input
              type="number"
              min="0"
              value={minPrice}
              onChange={(e) => {
                setMinPrice(e.target.value);
                setPage(1);
              }}
              placeholder="0"
              className="w-full px-3 py-2 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm tabular-nums focus:border-[#A65D43] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#82776D] mb-1.5">Max Price ({settings.currency})</label>
            <input
              type="number"
              min="0"
              value={maxPrice}
              onChange={(e) => {
                setMaxPrice(e.target.value);
                setPage(1);
              }}
              placeholder="500"
              className="w-full px-3 py-2 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm tabular-nums focus:border-[#A65D43] focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={clearFilters}
            className="px-4 py-2 rounded-md border border-[#E6DDD1] text-sm font-medium text-[#292521] hover:bg-[#FAF7F2] transition-colors"
          >
            Reset Filters
          </button>
        </div>
      )}

      {/* Results Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
          {[1, 2, 3, 4, 5, 6].map((n) => (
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
      ) : products.length === 0 ? (
        <div className="py-20 text-center bg-white border border-[#E6DDD1] rounded-lg">
          <p className="font-display text-2xl font-semibold text-[#292521] mb-2">No pieces match your search</p>
          <p className="text-sm text-[#82776D] mb-6">Try broadening your filters or exploring another craft category.</p>
          <button
            type="button"
            onClick={clearFilters}
            className="px-5 py-2.5 rounded-md bg-[#A65D43] text-white text-sm font-medium hover:bg-[#8C4B34] transition-colors"
          >
            Clear All Filters
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>

          {pagination.totalPages > 1 && (
            <div className="mt-12 flex items-center justify-center gap-3">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-md border border-[#E6DDD1] bg-white text-sm text-[#292521] disabled:opacity-40 hover:border-[#A65D43]"
              >
                <ChevronLeft className="w-4 h-4" />
                Previous
              </button>
              <span className="text-sm text-[#82776D] px-3 tabular-nums">
                Page {pagination.page} of {pagination.totalPages}
              </span>
              <button
                type="button"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-md border border-[#E6DDD1] bg-white text-sm text-[#292521] disabled:opacity-40 hover:border-[#A65D43]"
              >
                Next
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
