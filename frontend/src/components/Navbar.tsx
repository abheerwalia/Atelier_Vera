import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, ShoppingBag, Heart, User as UserIcon, Menu, X, ShieldCheck, LogOut, Package } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const { itemCount, setDrawerOpen } = useCart();
  const [searchTerm, setSearchTerm] = useState('');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const navigate = useNavigate();
  const isSoleAdmin = user?.role === 'admin' && user?.email.toLowerCase() === 'abheerwalia11@gmail.com';

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchTerm.trim();
    navigate(q ? `/catalogue?search=${encodeURIComponent(q)}` : '/catalogue');
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#FAF9F6]/95 backdrop-blur-md border-b border-[#E6E2D8]">
      {/* Subtle announcement bar */}
      <div className="bg-[#141413] text-[#FAF9F6] text-[11px] tracking-[0.14em] uppercase py-1.5 px-4 text-center">
        Complimentary Express Shipping Over ₹2,999 · Use <span className="font-semibold text-[#DEC098]">WELCOME15</span> for 15% Off
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Left: Mobile toggle + Nav links */}
        <div className="flex items-center gap-6">
          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            className="lg:hidden p-1.5 text-[#141413] hover:bg-[#EFECE4] rounded-md"
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </button>

          <Link to="/" className="font-editorial text-2xl sm:text-[26px] font-semibold tracking-[0.06em] text-[#141413]">
            ATELIER VERA
          </Link>

          <nav className="hidden lg:flex items-center gap-6 text-[13px] font-medium tracking-wide text-[#4A4740]">
            <Link to="/catalogue?category=women" className="hover:text-[#141413] transition-colors">
              Women
            </Link>
            <Link to="/catalogue?category=men" className="hover:text-[#141413] transition-colors">
              Men
            </Link>
            <Link to="/catalogue?newArrival=true" className="hover:text-[#141413] transition-colors">
              New Arrivals
            </Link>
            <Link to="/catalogue" className="hover:text-[#141413] transition-colors">
              All Catalogue
            </Link>
          </nav>
        </div>

        {/* Center/Right: Search + Actions */}
        <div className="flex items-center gap-3 sm:gap-4">
          <form onSubmit={handleSearch} className="hidden md:flex items-center relative">
            <Search size={15} className="absolute left-3 text-[#787368]" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search coats, linen, brands..."
              className="pl-9 pr-3 py-1.5 w-52 lg:w-64 text-xs bg-[#F2EFE8] border border-[#E2DDD2] rounded-full focus:outline-none focus:border-[#141413] transition-colors placeholder:text-[#8B8579]"
            />
          </form>

          {isSoleAdmin && (
            <Link
              to="/admin"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#141413] text-[#FAF9F6] text-xs font-medium hover:bg-[#2F2E2B] transition-colors"
            >
              <ShieldCheck size={14} />
              Admin
            </Link>
          )}

          <Link
            to="/profile?tab=wishlist"
            className="p-2 text-[#141413] hover:bg-[#EFECE4] rounded-full transition-colors"
            aria-label="Wishlist"
            title="Wishlist"
          >
            <Heart size={19} />
          </Link>

          {/* Account Menu */}
          <div className="relative">
            {user ? (
              <button
                type="button"
                onClick={() => setAccountMenuOpen(!accountMenuOpen)}
                className="flex items-center gap-2 px-2.5 py-1.5 rounded-full hover:bg-[#EFECE4] transition-colors text-xs font-medium"
              >
                <span className="w-6 h-6 rounded-full bg-[#141413] text-[#FAF9F6] flex items-center justify-center text-[11px] font-semibold uppercase">
                  {user.name.charAt(0)}
                </span>
                <span className="hidden sm:inline max-w-[90px] truncate">{user.name.split(' ')[0]}</span>
              </button>
            ) : (
              <Link
                to="/login"
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#D8D3C8] hover:border-[#141413] text-xs font-medium transition-colors"
              >
                <UserIcon size={15} />
                <span>Sign In</span>
              </Link>
            )}

            {accountMenuOpen && user && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setAccountMenuOpen(false)} />
                <div className="absolute right-0 mt-2 w-56 bg-white border border-[#E6E2D8] rounded-xl shadow-lg py-2 z-50 text-sm">
                  <div className="px-4 py-2 border-b border-[#F0EDE5]">
                    <p className="font-semibold text-[#141413] truncate">{user.name}</p>
                    <p className="text-xs text-[#787368] truncate">{user.email}</p>
                  </div>
                  <Link
                    to="/profile"
                    onClick={() => setAccountMenuOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2 hover:bg-[#F7F5F0] text-[#35332E]"
                  >
                    <UserIcon size={15} /> Profile &amp; Addresses
                  </Link>
                  <Link
                    to="/orders"
                    onClick={() => setAccountMenuOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2 hover:bg-[#F7F5F0] text-[#35332E]"
                  >
                    <Package size={15} /> Orders &amp; Returns
                  </Link>
                  {isSoleAdmin && (
                    <Link
                      to="/admin"
                      onClick={() => setAccountMenuOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2 hover:bg-[#F7F5F0] text-[#8E6B47] font-medium"
                    >
                      <ShieldCheck size={15} /> Admin Dashboard
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      logout();
                      setAccountMenuOpen(false);
                      navigate('/');
                    }}
                    className="w-full flex items-center gap-2.5 px-4 py-2 hover:bg-[#FDF2F2] text-[#9B2C2C] text-left mt-1 border-t border-[#F0EDE5]"
                  >
                    <LogOut size={15} /> Sign Out
                  </button>
                </div>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="relative p-2 text-[#141413] hover:bg-[#EFECE4] rounded-full transition-colors"
            aria-label="Shopping bag"
          >
            <ShoppingBag size={19} />
            {itemCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#8E6B47] text-white text-[10px] font-semibold flex items-center justify-center tabular-nums">
                {itemCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Mobile Menu */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-[#E6E2D8] bg-[#FAF9F6] px-4 py-4 space-y-4">
          <form onSubmit={handleSearch} className="flex items-center relative">
            <Search size={15} className="absolute left-3 text-[#787368]" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search products, brands..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-[#F2EFE8] border border-[#E2DDD2] rounded-lg focus:outline-none focus:border-[#141413]"
            />
          </form>
          <div className="grid grid-cols-2 gap-2 text-sm font-medium">
            <Link to="/catalogue?category=women" onClick={() => setMobileOpen(false)} className="px-3 py-2 rounded-lg bg-[#F2EFE8]">
              Women
            </Link>
            <Link to="/catalogue?category=men" onClick={() => setMobileOpen(false)} className="px-3 py-2 rounded-lg bg-[#F2EFE8]">
              Men
            </Link>
            <Link to="/catalogue?newArrival=true" onClick={() => setMobileOpen(false)} className="px-3 py-2 rounded-lg bg-[#F2EFE8]">
              New Arrivals
            </Link>
            <Link to="/catalogue" onClick={() => setMobileOpen(false)} className="px-3 py-2 rounded-lg bg-[#F2EFE8]">
              All Catalogue
            </Link>
            <Link to="/orders" onClick={() => setMobileOpen(false)} className="px-3 py-2 rounded-lg bg-[#F2EFE8]">
              My Orders
            </Link>
            {isSoleAdmin && (
              <Link to="/admin" onClick={() => setMobileOpen(false)} className="px-3 py-2 rounded-lg bg-[#141413] text-white">
                Admin Console
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
