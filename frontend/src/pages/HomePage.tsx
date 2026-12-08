import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Search, Sparkles, ShieldCheck, RotateCcw, Truck } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import ProductCard from '../components/ProductCard';
import type { Product } from '../types';

export default function HomePage() {
  const { user } = useAuth();
  const { showToast } = useCart();
  const navigate = useNavigate();

  const [newArrivals, setNewArrivals] = useState<Product[]>([]);
  const [trending, setTrending] = useState<Product[]>([]);
  const [heroSearch, setHeroSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const loadHomeProducts = async () => {
    try {
      const [newRes, trendRes] = await Promise.all([
        apiFetch<{ products: Product[] }>('/products?newArrival=true&sort=newest'),
        apiFetch<{ products: Product[] }>('/products?trending=true&sort=popularity')
      ]);
      setNewArrivals(newRes.products.slice(0, 4));
      setTrending(trendRes.products.slice(0, 4));
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHomeProducts();
  }, [user]);

  const handleToggleWishlist = async (productId: number) => {
    if (!user) {
      showToast('Please sign in to save items to your wishlist', 'error');
      navigate('/login');
      return;
    }
    try {
      const res = await apiFetch<{ wishlisted: boolean }>(`/products/wishlist/${productId}`, { method: 'POST' });
      const updateList = (list: Product[]) =>
        list.map((p) => (p.id === productId ? { ...p, is_wishlisted: res.wishlisted } : p));
      setNewArrivals(updateList);
      setTrending(updateList);
      showToast(res.wishlisted ? 'Saved to wishlist' : 'Removed from wishlist');
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    navigate(heroSearch.trim() ? `/catalogue?search=${encodeURIComponent(heroSearch.trim())}` : '/catalogue');
  };

  return (
    <div className="space-y-20">
      {/* Editorial Hero */}
      <section className="relative overflow-hidden bg-[#1D1C1A] text-[#FAF9F6]">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 min-h-[540px]">
          <div className="lg:col-span-6 px-6 sm:px-10 lg:px-12 py-14 lg:py-20 flex flex-col justify-center space-y-6 z-10">
            <span className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-[#DEC098]">
              <Sparkles size={14} /> Autumn / Winter Edit 2026
            </span>
            <h1 className="font-editorial text-4xl sm:text-5xl lg:text-6xl font-semibold leading-[1.08] tracking-tight">
              Quiet Tailoring, Crafted for Movement.
            </h1>
            <p className="text-sm sm:text-base text-[#C8C2B6] max-w-lg leading-relaxed">
              Discover architectural wool coats, Grade-A cashmere knitwear, and washed linen staples designed for
              modern men&apos;s and women&apos;s wardrobes.
            </p>

            {/* Quick Search */}
            <form onSubmit={handleHeroSearch} className="flex items-center max-w-md bg-white/10 backdrop-blur-md border border-white/20 rounded-full p-1.5">
              <Search size={16} className="ml-3 text-[#C8C2B6]" />
              <input
                type="text"
                value={heroSearch}
                onChange={(e) => setHeroSearch(e.target.value)}
                placeholder="Search coats, cashmere, silk dress..."
                className="flex-1 bg-transparent px-3 py-1.5 text-sm text-white placeholder:text-[#A9A397] focus:outline-none"
              />
              <button
                type="submit"
                className="px-4 py-1.5 rounded-full bg-[#FAF9F6] text-[#141413] text-xs font-semibold hover:bg-[#DEC098] transition-colors"
              >
                Search
              </button>
            </form>

            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                to="/catalogue?category=women"
                className="px-6 py-3 rounded-full bg-[#FAF9F6] text-[#141413] text-xs font-semibold uppercase tracking-wider hover:bg-[#DEC098] transition-colors inline-flex items-center gap-2"
              >
                Shop Women <ArrowRight size={14} />
              </Link>
              <Link
                to="/catalogue?category=men"
                className="px-6 py-3 rounded-full border border-white/30 text-[#FAF9F6] text-xs font-semibold uppercase tracking-wider hover:bg-white/10 transition-colors inline-flex items-center gap-2"
              >
                Shop Men <ArrowRight size={14} />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6 relative min-h-[340px] lg:min-h-full">
            <img
              src="/images/hero-editorial.jpg"
              alt="Atelier Vera Autumn Winter Campaign"
              className="w-full h-full object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#1D1C1A] via-transparent to-transparent lg:w-24" />
          </div>
        </div>
      </section>

      {/* Value Pillars */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            {
              icon: Truck,
              title: 'Complimentary Express Delivery',
              desc: 'Free insured shipping on all orders over ₹2,999.'
            },
            {
              icon: RotateCcw,
              title: 'Effortless 14-Day Returns',
              desc: 'Instant return request tracking & automated refunds.'
            },
            {
              icon: ShieldCheck,
              title: 'Verified Razorpay Checkout',
              desc: 'Cryptographically verified payments with live stock lock.'
            }
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="p-5 rounded-2xl bg-[#F3F1EC] border border-[#E6E2D8] flex items-start gap-3.5">
                <div className="p-2.5 rounded-xl bg-white border border-[#E6E2D8] text-[#8E6B47]">
                  <Icon size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-[#141413]">{item.title}</h3>
                  <p className="text-xs text-[#6B665D] mt-0.5">{item.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Men's & Women's Category Discovery */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-[#8E6B47] font-semibold">Departments</p>
            <h2 className="font-editorial text-3xl sm:text-4xl font-semibold mt-1">Explore by Category</h2>
          </div>
          <Link to="/catalogue" className="text-xs font-semibold uppercase tracking-wider text-[#141413] hover:text-[#8E6B47] flex items-center gap-1">
            Full Catalogue <ArrowRight size={14} />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Link
            to="/catalogue?category=women"
            className="group relative aspect-[16/10] rounded-2xl overflow-hidden border border-[#E6E2D8] bg-[#EFECE4]"
          >
            <img
              src="/images/women-trench.jpg"
              alt="Womenswear Collection"
              className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-700"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
            <div className="absolute bottom-6 left-6 right-6 flex items-end justify-between text-white">
              <div>
                <p className="text-[11px] uppercase tracking-[0.2em] text-[#DEC098]">Womenswear</p>
                <h3 className="font-editorial text-3xl font-semibold mt-0.5">Blazers, Silk &amp; Trench Coats</h3>
              </div>
              <span className="w-10 h-10 rounded-full bg-white text-[#141413] flex items-center justify-center group-hover:translate-x-1 transition-transform">
                <ArrowRight size={16} />
              </span>
            </div>
          </Link>

          <Link
            to="/catalogue?category=men"
            className="group relative aspect-[16/10] rounded-2xl overflow-hidden border border-[#E6E2D8] bg-[#EFECE4]"
          >
            <img
              src="/images/men-coat.jpg"
              alt="Menswear Collection"
              className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-700"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
            <div className="absolute bottom-6 left-6 right-6 flex items-end justify-between text-white">
              <div>
                <p className="text-[11px] uppercase tracking-[0.2em] text-[#DEC098]">Menswear</p>
                <h3 className="font-editorial text-3xl font-semibold mt-0.5">Wool Coats, Merino &amp; Selvedge</h3>
              </div>
              <span className="w-10 h-10 rounded-full bg-white text-[#141413] flex items-center justify-center group-hover:translate-x-1 transition-transform">
                <ArrowRight size={16} />
              </span>
            </div>
          </Link>
        </div>

        {/* Subcategory quick pills */}
        <div className="flex flex-wrap gap-2 pt-2">
          {['Outerwear', 'Knitwear', 'Dresses', 'Shirts', 'Trousers', 'Denim'].map((sub) => (
            <Link
              key={sub}
              to={`/catalogue?subcategory=${encodeURIComponent(sub)}`}
              className="px-4 py-2 rounded-full bg-white border border-[#DFDAD0] text-xs font-medium text-[#35332E] hover:border-[#141413] hover:bg-[#141413] hover:text-white transition-colors"
            >
              {sub}
            </Link>
          ))}
        </div>
      </section>

      {/* New Arrivals */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-[#8E6B47] font-semibold">Just Landed</p>
            <h2 className="font-editorial text-3xl sm:text-4xl font-semibold mt-1">New Arrivals</h2>
          </div>
          <Link to="/catalogue?newArrival=true" className="text-xs font-semibold uppercase tracking-wider hover:text-[#8E6B47] flex items-center gap-1">
            View All <ArrowRight size={14} />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="aspect-[3/4] rounded-xl bg-[#ECE8DF] animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
            {newArrivals.map((p) => (
              <ProductCard key={p.id} product={p} onToggleWishlist={handleToggleWishlist} />
            ))}
          </div>
        )}
      </section>

      {/* Trending Now */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-[#8E6B47] font-semibold">Most Coveted</p>
            <h2 className="font-editorial text-3xl sm:text-4xl font-semibold mt-1">Trending Now</h2>
          </div>
          <Link to="/catalogue?trending=true" className="text-xs font-semibold uppercase tracking-wider hover:text-[#8E6B47] flex items-center gap-1">
            Shop Trending <ArrowRight size={14} />
          </Link>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
          {trending.map((p) => (
            <ProductCard key={p.id} product={p} onToggleWishlist={handleToggleWishlist} />
          ))}
        </div>
      </section>

      {/* Promotional Coupon Banner */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rounded-3xl bg-[#EFEBE2] border border-[#DDD6C8] px-6 sm:px-12 py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8E6B47]">Private Client Privileges</p>
            <h3 className="font-editorial text-3xl font-semibold text-[#141413]">
              Enjoy 15% Off Your First Order with <span className="underline decoration-[#8E6B47]">WELCOME15</span>
            </h3>
            <p className="text-sm text-[#5F5A50]">
              Or use <code className="px-1.5 py-0.5 rounded bg-white border border-[#DCD5C7] font-semibold">ATELIER500</code> for ₹500 off orders above ₹2,999.
            </p>
          </div>
          <Link
            to="/catalogue"
            className="shrink-0 px-6 py-3 rounded-full bg-[#141413] text-[#FAF9F6] text-xs font-semibold uppercase tracking-wider hover:bg-[#2F2E2B] transition-colors"
          >
            Explore Collection
          </Link>
        </div>
      </section>
    </div>
  );
}
