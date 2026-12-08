import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { X, Trash2, Plus, Minus, ShoppingBag, Tag, ArrowRight } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { formatINR } from '../lib/api';

export default function CartDrawer() {
  const {
    items,
    pricing,
    drawerOpen,
    setDrawerOpen,
    updateQuantity,
    removeItem,
    applyCoupon,
    clearCoupon,
    showToast
  } = useCart();
  const [couponInput, setCouponInput] = useState('');
  const [couponBusy, setCouponBusy] = useState(false);
  const navigate = useNavigate();

  if (!drawerOpen) return null;

  const progressPct = Math.min(
    100,
    Math.round(((pricing.freeShippingThreshold - pricing.amountForFreeShipping) / pricing.freeShippingThreshold) * 100)
  );

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponInput.trim()) return;
    setCouponBusy(true);
    try {
      await applyCoupon(couponInput.trim());
      setCouponInput('');
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setCouponBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-black/40 backdrop-blur-[2px]" onClick={() => setDrawerOpen(false)} />
      <aside className="relative w-full max-w-md bg-[#FAF9F6] h-full shadow-2xl flex flex-col z-10 border-l border-[#E6E2D8]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#E6E2D8] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShoppingBag size={18} />
            <h2 className="font-editorial text-xl font-semibold">Shopping Bag</h2>
          </div>
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            className="p-1.5 rounded-full hover:bg-[#EFECE4]"
            aria-label="Close bag"
          >
            <X size={18} />
          </button>
        </div>

        {/* Free shipping progress */}
        {items.length > 0 && (
          <div className="px-6 py-3 bg-[#F3F1EC] border-b border-[#E6E2D8] text-xs">
            <p className="text-[#4A4740] mb-1.5">
              {pricing.amountForFreeShipping > 0
                ? `Add ${formatINR(pricing.amountForFreeShipping)} more for complimentary express shipping`
                : 'You have unlocked complimentary express shipping'}
            </p>
            <div className="h-1.5 w-full bg-[#DFDAD0] rounded-full overflow-hidden">
              <div className="h-full bg-[#8E6B47] transition-all duration-300" style={{ width: `${progressPct}%` }} />
            </div>
          </div>
        )}

        {/* Items */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12 space-y-4">
              <div className="w-14 h-14 rounded-full bg-[#EFECE4] flex items-center justify-center text-[#787368]">
                <ShoppingBag size={24} />
              </div>
              <div>
                <p className="font-medium text-[#141413]">Your bag is currently empty</p>
                <p className="text-xs text-[#787368] mt-1">Explore tailored outerwear, knitwear, and seasonal staples.</p>
              </div>
              <Link
                to="/catalogue"
                onClick={() => setDrawerOpen(false)}
                className="px-5 py-2.5 rounded-full bg-[#141413] text-[#FAF9F6] text-xs font-medium tracking-wide"
              >
                Browse Catalogue
              </Link>
            </div>
          ) : (
            items.map((item) => (
              <div key={item.variant_id} className="flex gap-4 pb-4 border-b border-[#ECE8DF]">
                <Link
                  to={`/product/${item.slug}`}
                  onClick={() => setDrawerOpen(false)}
                  className="w-20 h-24 rounded-lg overflow-hidden bg-[#EFECE4] shrink-0 border border-[#E6E2D8]"
                >
                  <img src={item.image_url} alt={item.name} className="w-full h-full object-cover" />
                </Link>
                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  <div>
                    <div className="flex justify-between items-start gap-2">
                      <Link
                        to={`/product/${item.slug}`}
                        onClick={() => setDrawerOpen(false)}
                        className="text-sm font-medium text-[#141413] hover:text-[#8E6B47] line-clamp-1"
                      >
                        {item.name}
                      </Link>
                      <button
                        type="button"
                        onClick={() => removeItem(item.id, item.variant_id)}
                        className="text-[#8B8579] hover:text-[#9B2C2C] p-0.5"
                        aria-label="Remove item"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                    <p className="text-xs text-[#787368] mt-0.5">
                      {item.size} · {item.color_name}
                    </p>
                    {item.unavailable && (
                      <p className="text-[11px] text-[#9B2C2C] font-medium mt-0.5">Currently out of stock</p>
                    )}
                  </div>

                  <div className="flex items-center justify-between mt-2">
                    <div className="inline-flex items-center border border-[#DDD8CD] rounded-full bg-white">
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.id, item.variant_id, item.quantity - 1)}
                        className="p-1.5 text-[#4A4740] hover:text-[#141413]"
                        aria-label="Decrease quantity"
                      >
                        <Minus size={12} />
                      </button>
                      <span className="px-2.5 text-xs font-medium tabular-nums">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.id, item.variant_id, item.quantity + 1)}
                        disabled={item.quantity >= item.stock}
                        className="p-1.5 text-[#4A4740] hover:text-[#141413] disabled:opacity-30"
                        aria-label="Increase quantity"
                      >
                        <Plus size={12} />
                      </button>
                    </div>
                    <span className="text-sm font-semibold tabular-nums">{formatINR(item.line_total)}</span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer Totals */}
        {items.length > 0 && (
          <div className="border-t border-[#E6E2D8] bg-white px-6 py-4 space-y-3">
            {/* Coupon */}
            {pricing.appliedCoupon ? (
              <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#F2F6EE] border border-[#C8DBC0] text-xs">
                <span className="flex items-center gap-1.5 text-[#2E5E24] font-medium">
                  <Tag size={13} /> {pricing.appliedCoupon.code} applied (-{formatINR(pricing.couponDiscount)})
                </span>
                <button type="button" onClick={clearCoupon} className="text-[#596852] underline">
                  Remove
                </button>
              </div>
            ) : (
              <form onSubmit={handleApplyCoupon} className="flex gap-2">
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  placeholder="Promo code (e.g. WELCOME15)"
                  className="flex-1 px-3 py-1.5 text-xs border border-[#DCD7CC] rounded-lg focus:outline-none focus:border-[#141413]"
                />
                <button
                  type="submit"
                  disabled={couponBusy}
                  className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[#141413] hover:bg-[#141413] hover:text-white transition-colors"
                >
                  Apply
                </button>
              </form>
            )}

            <div className="space-y-1 text-xs text-[#59554C]">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span className="tabular-nums font-medium text-[#141413]">{formatINR(pricing.saleSubtotal)}</span>
              </div>
              {pricing.couponDiscount > 0 && (
                <div className="flex justify-between text-[#2E5E24]">
                  <span>Coupon Discount</span>
                  <span className="tabular-nums">-{formatINR(pricing.couponDiscount)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Shipping</span>
                <span className="tabular-nums">{pricing.shippingFee === 0 ? 'Complimentary' : formatINR(pricing.shippingFee)}</span>
              </div>
              <div className="flex justify-between">
                <span>Estimated GST (5%)</span>
                <span className="tabular-nums">{formatINR(pricing.taxAmount)}</span>
              </div>
              <div className="flex justify-between text-sm font-semibold text-[#141413] pt-2 border-t border-[#F0EDE5]">
                <span>Total</span>
                <span className="tabular-nums">{formatINR(pricing.totalAmount)}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <Link
                to="/cart"
                onClick={() => setDrawerOpen(false)}
                className="py-2.5 text-center rounded-full border border-[#141413] text-xs font-semibold hover:bg-[#F3F1EC] transition-colors"
              >
                View Full Bag
              </Link>
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  navigate('/checkout');
                }}
                className="py-2.5 px-4 rounded-full bg-[#141413] text-[#FAF9F6] text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-[#2C2B28] transition-colors"
              >
                Checkout <ArrowRight size={14} />
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
