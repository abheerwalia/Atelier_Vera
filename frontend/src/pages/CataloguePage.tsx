import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { SlidersHorizontal, X, Search } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import ProductCard from '../components/ProductCard';
import type { Product } from '../types';

export default function CataloguePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const { showToast } = useCart();
  const navigate = useNavigate();

  const [products, setProducts] = useState<Product[]>([]);
  const [facets, setFacets] = useState<{ brands: string[]; subcategories: string[]; sizes: string[] }>({
    brands: [],
    subcategories: [],
    sizes: []
  });
  const [loading, setLoading] = useState(true);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const search = searchParams.get('search') || '';
  const category = searchParams.get('category') || 'all';
  const subcategory = searchParams.get('subcategory') || 'all';
  const brand = searchParams.get('brand') || '';
  const size = searchParams.get('size') || '';
  const minPrice = searchParams.get('minPrice') || '';
  const maxPrice = searchParams.get('maxPrice') || '';
  const sort = searchParams.get('sort') || 'newest';
  const newArrival = searchParams.get('newArrival') || '';
  const trending = searchParams.get('trending') || '';
  const inStockOnly = searchParams.get('inStockOnly') || '';

  const [localSearch, setLocalSearch] = useState(search);

  useEffect(() => {
    setLocalSearch(search);
  }, [search]);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const qs = searchParams.toString();
        const data = await apiFetch<{
          products: Product[];
          facets: { brands: string[]; subcategories: string[]; sizes: string[] };
        }>(`/products${qs ? `?${qs}` : ''}`);
        if (active) {
          setProducts(data.products);
          setFacets(data.facets);
        }
      } catch {
        // ignore
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [searchParams, user]);

  const updateParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (!value || value === 'all') {
      next.delete(key);
    } else {
      next.set(key, value);
    }
    setSearchParams(next);
  };

  const toggleMultiParam = (key: string, item: string) => {
    const current = (searchParams.get(key) || '').split(',').filter(Boolean);
    const exists = current.includes(item);
    const updated = exists ? current.filter((x) => x !== item) : [...current, item];
    updateParam(key, updated.join(','));
  };

  const clearAllFilters = () => {
    setSearchParams(new URLSearchParams());
  };

  const handleToggleWishlist = async (productId: number) => {
    if (!user) {
      showToast('Please sign in to save items to your wishlist', 'error');
      navigate('/login');
      return;
    }
    const res = await apiFetch<{ wishlisted: boolean }>(`/products/wishlist/${productId}`, { method: 'POST' });
    setProducts((prev) => prev.map((p) => (p.id === productId ? { ...p, is_wishlisted: res.wishlisted } : p)));
    showToast(res.wishlisted ? 'Saved to wishlist' : 'Removed from wishlist');
  };

  const selectedBrands = brand.split(',').filter(Boolean);
  const selectedSizes = size.split(',').filter(Boolean);

  const FilterPanel = (
    <div className="space-y-6">
      {/* Category */}
      <div>
        <h4 className="text-xs font-semibold uppercase tracking-wider text-[#141413] mb-2.5">Category</h4>
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'all', label: 'All' },
            { id: 'women', label: 'Women' },
            { id: 'men', label: 'Men' }
          ].map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => updateParam('category', c.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                category === c.id
                  ? 'bg-[#141413] text-white border-[#141413]'
                  : 'bg-white text-[#4A4740] border-[#DFDAD0] hover:border-[#141413]'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {/* Subcategory */}
      <div>
        <h4 className="text-xs font-semibold uppercase tracking-wider text-[#141413] mb-2.5">Collection</h4>
        <div className="space-y-1.5">
          <button
            type="button"
            onClick={() => updateParam('subcategory', 'all')}
            className={`block text-xs ${subcategory === 'all' ? 'font-semibold text-[#8E6B47]' : 'text-[#59554C] hover:text-[#141413]'}`}
          >
            All Apparel
          </button>
          {facets.subcategories.map((sub) => (
            <button
              key={sub}
              type="button"
              onClick={() => updateParam('subcategory', sub)}
              className={`block text-xs ${
                subcategory.toLowerCase() === sub.toLowerCase()
                  ? 'font-semibold text-[#8E6B47]'
                  : 'text-[#59554C] hover:text-[#141413]'
              }`}
            >
              {sub}
            </button>
          ))}
        </div>
      </div>

      {/* Price Range */}
      <div>
        <h4 className="text-xs font-semibold uppercase tracking-wider text-[#141413] mb-2.5">Price Range (₹)</h4>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            placeholder="Min ₹"
            value={minPrice}
            onChange={(e) => updateParam('minPrice', e.target.value)}
            className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#DCD7CC] rounded-lg focus:outline-none focus:border-[#141413]"
          />
          <input
            type="number"
            placeholder="Max ₹"
            value={maxPrice}
            onChange={(e) => updateParam('maxPrice', e.target.value)}
            className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#DCD7CC] rounded-lg focus:outline-none focus:border-[#141413]"
          />
        </div>
      </div>

      {/* Size */}
      <div>
        <h4 className="text-xs font-semibold uppercase tracking-wider text-[#141413] mb-2.5">Size</h4>
        <div className="flex flex-wrap gap-1.5">
          {facets.sizes.map((s) => {
            const active = selectedSizes.includes(s);
            return (
              <button
                key={s}
                type="button"
                onClick={() => toggleMultiParam('size', s)}
                className={`px-3 py-1 rounded-md text-xs font-medium border transition-colors ${
                  active
                    ? 'bg-[#141413] text-white border-[#141413]'
                    : 'bg-white text-[#4A4740] border-[#DFDAD0] hover:border-[#141413]'
                }`}
              >
                {s}
              </button>
            );
          })}
        </div>
      </div>

      {/* Brand */}
      <div>
        <h4 className="text-xs font-semibold uppercase tracking-wider text-[#141413] mb-2.5">Brand</h4>
        <div className="space-y-2">
          {facets.brands.map((b) => (
            <label key={b} className="flex items-center gap-2 text-xs text-[#4A4740] cursor-pointer">
              <input
                type="checkbox"
                checked={selectedBrands.includes(b)}
                onChange={() => toggleMultiParam('brand', b)}
                className="rounded border-[#C8C2B6] accent-[#141413]"
              />
              {b}
            </label>
          ))}
        </div>
      </div>

      {/* Toggles */}
      <div className="space-y-2 pt-2 border-t border-[#E6E2D8]">
        <label className="flex items-center gap-2 text-xs text-[#4A4740] cursor-pointer">
          <input
            type="checkbox"
            checked={inStockOnly === 'true'}
            onChange={(e) => updateParam('inStockOnly', e.target.checked ? 'true' : '')}
            className="accent-[#141413]"
          />
          In-stock items only
        </label>
        <label className="flex items-center gap-2 text-xs text-[#4A4740] cursor-pointer">
          <input
            type="checkbox"
            checked={newArrival === 'true'}
            onChange={(e) => updateParam('newArrival', e.target.checked ? 'true' : '')}
            className="accent-[#141413]"
          />
          New Arrivals
        </label>
        <label className="flex items-center gap-2 text-xs text-[#4A4740] cursor-pointer">
          <input
            type="checkbox"
            checked={trending === 'true'}
            onChange={(e) => updateParam('trending', e.target.checked ? 'true' : '')}
            className="accent-[#141413]"
          />
          Trending Pieces
        </label>
      </div>

      <button
        type="button"
        onClick={clearAllFilters}
        className="w-full py-2 rounded-full border border-[#D4CEC2] text-xs font-medium text-[#59554C] hover:border-[#141413] hover:text-[#141413]"
      >
        Reset All Filters
      </button>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-8 border-b border-[#E6E2D8]">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-[#8E6B47] font-semibold">Atelier Catalogue</p>
          <h1 className="font-editorial text-4xl font-semibold mt-1 capitalize">
            {category === 'all' ? 'All Ready-to-Wear' : `${category}'s Collection`}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateParam('search', localSearch.trim());
            }}
            className="relative"
          >
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#787368]" />
            <input
              type="text"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="Filter by keyword..."
              className="pl-8 pr-3 py-2 text-xs bg-white border border-[#DCD7CC] rounded-full w-48 sm:w-56 focus:outline-none focus:border-[#141413]"
            />
          </form>

          <select
            value={sort}
            onChange={(e) => updateParam('sort', e.target.value)}
            className="px-3.5 py-2 text-xs bg-white border border-[#DCD7CC] rounded-full focus:outline-none focus:border-[#141413]"
            aria-label="Sort products"
          >
            <option value="newest">Sort: Newest</option>
            <option value="popularity">Sort: Popularity</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="discount">Biggest Savings</option>
          </select>

          <button
            type="button"
            onClick={() => setMobileFiltersOpen(true)}
            className="lg:hidden inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white border border-[#DCD7CC] rounded-full"
          >
            <SlidersHorizontal size={14} /> Filters
          </button>
        </div>
      </div>

      {/* Main Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pt-8">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block lg:col-span-3 pr-4 border-r border-[#EAE6DD]">{FilterPanel}</aside>

        {/* Product Grid */}
        <div className="lg:col-span-9">
          <div className="flex items-center justify-between mb-5 text-xs text-[#6B665D]">
            <span>Showing {products.length} {products.length === 1 ? 'piece' : 'pieces'}</span>
          </div>

          {loading ? (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div key={n} className="aspect-[3/4] rounded-xl bg-[#ECE8DF] animate-pulse" />
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="text-center py-20 bg-[#F3F1EC] rounded-2xl border border-[#E6E2D8] space-y-3">
              <p className="font-editorial text-2xl font-semibold">No matching pieces found</p>
              <p className="text-xs text-[#6B665D]">Try adjusting your price range, sizes, or search keywords.</p>
              <button
                type="button"
                onClick={clearAllFilters}
                className="px-5 py-2 rounded-full bg-[#141413] text-white text-xs font-medium"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-5 sm:gap-6">
              {products.map((p) => (
                <ProductCard key={p.id} product={p} onToggleWishlist={handleToggleWishlist} />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 flex justify-start lg:hidden">
          <div className="fixed inset-0 bg-black/40" onClick={() => setMobileFiltersOpen(false)} />
          <div className="relative w-80 max-w-[85vw] bg-[#FAF9F6] h-full p-6 overflow-y-auto z-10 shadow-xl">
            <div className="flex items-center justify-between pb-4 mb-5 border-b border-[#E6E2D8]">
              <h3 className="font-editorial text-xl font-semibold">Filters</h3>
              <button type="button" onClick={() => setMobileFiltersOpen(false)} className="p-1">
                <X size={18} />
              </button>
            </div>
            {FilterPanel}
          </div>
        </div>
      )}
    </div>
  );
}
