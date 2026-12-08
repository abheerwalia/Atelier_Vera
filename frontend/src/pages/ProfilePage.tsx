import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { User as UserIcon, MapPin, Heart, Plus, Trash2, Check } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import ProductCard from '../components/ProductCard';
import type { Product } from '../types';

export default function ProfilePage() {
  const { user, addresses, loading, refreshProfile } = useAuth();
  const { showToast } = useCart();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') || 'profile';

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [wishlist, setWishlist] = useState<Product[]>([]);
  const [showAddAddress, setShowAddAddress] = useState(false);
  const [addrForm, setAddrForm] = useState({
    label: 'Home',
    full_name: '',
    phone: '',
    line1: '',
    line2: '',
    city: '',
    state: '',
    postal_code: '',
    country: 'India',
    is_default: false
  });

  useEffect(() => {
    if (!loading && !user) {
      navigate('/login?redirect=/profile');
    } else if (user) {
      setName(user.name);
      setPhone(user.phone || '');
    }
  }, [user, loading, navigate]);

  useEffect(() => {
    if (user && activeTab === 'wishlist') {
      apiFetch<{ products: Product[] }>('/products/wishlist')
        .then((res) => setWishlist(res.products))
        .catch(() => {});
    }
  }, [user, activeTab]);

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({ name, phone })
      });
      await refreshProfile();
      showToast('Profile updated');
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/auth/addresses', {
        method: 'POST',
        body: JSON.stringify(addrForm)
      });
      await refreshProfile();
      setShowAddAddress(false);
      setAddrForm({
        label: 'Home',
        full_name: '',
        phone: '',
        line1: '',
        line2: '',
        city: '',
        state: '',
        postal_code: '',
        country: 'India',
        is_default: false
      });
      showToast('Address added');
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleSetDefault = async (addressId: number) => {
    await apiFetch(`/auth/addresses/${addressId}`, {
      method: 'PUT',
      body: JSON.stringify({ is_default: true })
    });
    await refreshProfile();
    showToast('Default shipping address updated');
  };

  const handleDeleteAddress = async (addressId: number) => {
    await apiFetch(`/auth/addresses/${addressId}`, { method: 'DELETE' });
    await refreshProfile();
    showToast('Address removed');
  };

  const handleToggleWishlist = async (productId: number) => {
    await apiFetch(`/products/wishlist/${productId}`, { method: 'POST' });
    setWishlist((prev) => prev.filter((p) => p.id !== productId));
    showToast('Removed from wishlist');
  };

  if (!user) return null;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="pb-6 border-b border-[#E6E2D8] flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-[#8E6B47] font-semibold">Client Account</p>
          <h1 className="font-editorial text-4xl font-semibold mt-1">{user.name}</h1>
          <p className="text-xs text-[#787368] mt-0.5">{user.email}</p>
        </div>

        <div className="flex gap-2">
          {[
            { id: 'profile', label: 'Profile', icon: UserIcon },
            { id: 'addresses', label: 'Addresses', icon: MapPin },
            { id: 'wishlist', label: 'Wishlist', icon: Heart }
          ].map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSearchParams({ tab: t.id })}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold transition-colors ${
                  active ? 'bg-[#141413] text-white' : 'bg-[#EFECE4] text-[#4A4740] hover:bg-[#E4DFD4]'
                }`}
              >
                <Icon size={14} /> {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {activeTab === 'profile' && (
        <form onSubmit={handleUpdateProfile} className="max-w-lg p-6 rounded-2xl bg-white border border-[#E6E2D8] space-y-4">
          <h2 className="font-editorial text-2xl font-semibold">Personal Information</h2>
          <div className="space-y-3 text-xs">
            <div>
              <label className="block font-medium text-[#4A4740] mb-1">Full Name</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 border border-[#DCD7CC] rounded-xl"
              />
            </div>
            <div>
              <label className="block font-medium text-[#4A4740] mb-1">Email</label>
              <input
                disabled
                value={user.email}
                className="w-full px-3.5 py-2.5 border border-[#E6E2D8] bg-[#F6F4EF] rounded-xl text-[#787368]"
              />
            </div>
            <div>
              <label className="block font-medium text-[#4A4740] mb-1">Phone Number</label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 border border-[#DCD7CC] rounded-xl"
              />
            </div>
          </div>
          <button
            type="submit"
            className="px-6 py-2.5 rounded-full bg-[#141413] text-white text-xs font-semibold hover:bg-[#2C2B28]"
          >
            Save Changes
          </button>
        </form>
      )}

      {activeTab === 'addresses' && (
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-editorial text-2xl font-semibold">Saved Shipping Addresses</h2>
            <button
              type="button"
              onClick={() => setShowAddAddress(!showAddAddress)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#141413] text-white text-xs font-semibold"
            >
              <Plus size={14} /> Add Address
            </button>
          </div>

          {showAddAddress && (
            <form onSubmit={handleAddAddress} className="p-6 rounded-2xl bg-white border border-[#E6E2D8] space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <input
                  required
                  placeholder="Label (Home / Office)"
                  value={addrForm.label}
                  onChange={(e) => setAddrForm({ ...addrForm, label: e.target.value })}
                  className="px-3 py-2.5 border border-[#DCD7CC] rounded-xl"
                />
                <input
                  required
                  placeholder="Recipient Name"
                  value={addrForm.full_name}
                  onChange={(e) => setAddrForm({ ...addrForm, full_name: e.target.value })}
                  className="px-3 py-2.5 border border-[#DCD7CC] rounded-xl"
                />
                <input
                  required
                  placeholder="Phone"
                  value={addrForm.phone}
                  onChange={(e) => setAddrForm({ ...addrForm, phone: e.target.value })}
                  className="px-3 py-2.5 border border-[#DCD7CC] rounded-xl"
                />
                <input
                  required
                  placeholder="Postal Code"
                  value={addrForm.postal_code}
                  onChange={(e) => setAddrForm({ ...addrForm, postal_code: e.target.value })}
                  className="px-3 py-2.5 border border-[#DCD7CC] rounded-xl"
                />
                <input
                  required
                  placeholder="Address Line 1"
                  value={addrForm.line1}
                  onChange={(e) => setAddrForm({ ...addrForm, line1: e.target.value })}
                  className="sm:col-span-2 px-3 py-2.5 border border-[#DCD7CC] rounded-xl"
                />
                <input
                  placeholder="Address Line 2 (Optional)"
                  value={addrForm.line2}
                  onChange={(e) => setAddrForm({ ...addrForm, line2: e.target.value })}
                  className="sm:col-span-2 px-3 py-2.5 border border-[#DCD7CC] rounded-xl"
                />
                <input
                  required
                  placeholder="City"
                  value={addrForm.city}
                  onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })}
                  className="px-3 py-2.5 border border-[#DCD7CC] rounded-xl"
                />
                <input
                  required
                  placeholder="State"
                  value={addrForm.state}
                  onChange={(e) => setAddrForm({ ...addrForm, state: e.target.value })}
                  className="px-3 py-2.5 border border-[#DCD7CC] rounded-xl"
                />
              </div>
              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={addrForm.is_default}
                  onChange={(e) => setAddrForm({ ...addrForm, is_default: e.target.checked })}
                />
                Set as default address
              </label>
              <button type="submit" className="px-5 py-2.5 rounded-full bg-[#141413] text-white text-xs font-semibold">
                Save Address
              </button>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {addresses.map((addr) => (
              <div key={addr.id} className="p-5 rounded-2xl bg-white border border-[#E6E2D8] flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="px-2.5 py-0.5 rounded bg-[#F3F1EC] text-[10px] font-semibold uppercase tracking-wider">
                      {addr.label}
                    </span>
                    {addr.is_default === 1 && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2E5E24]">
                        <Check size={12} /> Default
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-semibold">{addr.full_name}</p>
                  <p className="text-xs text-[#59554C] mt-1">{addr.line1}{addr.line2 ? `, ${addr.line2}` : ''}</p>
                  <p className="text-xs text-[#59554C]">{addr.city}, {addr.state} — {addr.postal_code}</p>
                  <p className="text-xs text-[#787368] mt-1">{addr.phone}</p>
                </div>

                <div className="flex items-center gap-3 pt-2 border-t border-[#F0EDE5] text-xs">
                  {addr.is_default !== 1 && (
                    <button
                      type="button"
                      onClick={() => handleSetDefault(addr.id)}
                      className="font-semibold text-[#8E6B47] hover:underline"
                    >
                      Set as Default
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDeleteAddress(addr.id)}
                    className="ml-auto text-[#8B8579] hover:text-[#9B2C2C] inline-flex items-center gap-1"
                  >
                    <Trash2 size={13} /> Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'wishlist' && (
        <div className="space-y-5">
          <h2 className="font-editorial text-2xl font-semibold">Saved Wishlist</h2>
          {wishlist.length === 0 ? (
            <p className="text-sm text-[#6B665D] py-8">Your wishlist is currently empty.</p>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
              {wishlist.map((p) => (
                <ProductCard key={p.id} product={p} onToggleWishlist={handleToggleWishlist} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
