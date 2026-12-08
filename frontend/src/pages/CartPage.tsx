import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Trash2, Plus, Minus, Tag, ArrowRight, ShoppingBag } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { formatINR } from '../lib/api';

export default function CartPage() {
  const { items, pricing, updateQuantity, removeItem, applyCoupon, clearCoupon, showToast } = useCart();
  const [couponInput, setCouponInput] = useState('');
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponInput.trim()) return;
    setBusy(true);
    try {
      await applyCoupon(couponInput.trim());
      setCouponInput('');
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  if (items.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-24 text-center space-y-5">
        <div className="w-16 h-16 rounded-full bg-[#EFECE4] mx-auto flex items-center justify-center text-[#787368]">
          <ShoppingBag size={28} />
        </div>
        <h1 className="font-editorial text-4xl font-semibold">Your Shopping Bag is Empty</h1>
        <p className="text-sm text-[#6B665D]">Discover tailored outerwear, knitwear, and contemporary essentials.</p>
        <Link
          to="/catalogue"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#141413] text-white text-xs font-semibold uppercase tracking-wider"
        >
          Explore Catalogue <ArrowRight size={14} />
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <h1 className="font-editorial text-4xl font-semibold pb-6 border-b border-[#E6E2D8]">Shopping Bag</h1>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 pt-8">
        <div className="lg:col-span-8 space-y-4">
          {items.map((item) => (
            <div
              key={item.variant_id}
              className="flex gap-5 p-4 rounded-2xl bg-white border border-[#E6E2D8] items-center"
            >
              <Link
                to={`/product/${item.slug}`}
                className="w-24 h-32 rounded-xl overflow-hidden bg-[#F1EEE7] shrink-0 border border-[#E6E2D8]"
              >
                <img src={item.image_url} alt={item.name} className="w-full h-full object-cover" />
              </Link>

              <div className="flex-1 min-w-0 space-y-1.5">
                <p className="text-[11px] uppercase tracking-wider text-[#8E6B47] font-semibold">{item.brand}</p>
                <Link to={`/product/${item.slug}`} className="text-base font-medium text-[#141413] hover:text-[#8E6B47] block">
                  {item.name}
                </Link>
                <div className="flex items-center gap-2 text-xs text-[#6B665D]">
                  <span>Size: <strong>{item.size}</strong></span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-3 h-3 rounded-full border border-black/20" style={{ backgroundColor: item.color_hex }} />
                    {item.color_name}
                  </span>
                </div>

                {item.unavailable && (
                  <p className="text-xs text-[#9B2C2C] font-medium">Out of stock — remove to continue</p>
                )}

                <div className="flex items-center justify-between pt-2">
                  <div className="inline-flex items-center border border-[#D8D3C8] rounded-full bg-[#FAF9F6]">
                    <button
                      type="button"
                      onClick={() => updateQuantity(item.id, item.variant_id, item.quantity - 1)}
                      className="p-2 text-[#4A4740] hover:text-[#141413]"
                    >
                      <Minus size={13} />
                    </button>
                    <span className="px-3 text-xs font-semibold tabular-nums">{item.quantity}</span>
                    <button
                      type="button"
                      onClick={() => updateQuantity(item.id, item.variant_id, item.quantity + 1)}
                      disabled={item.quantity >= item.stock}
                      className="p-2 text-[#4A4740] hover:text-[#141413] disabled:opacity-30"
                    >
                      <Plus size={13} />
                    </button>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="text-right tabular-nums">
                      <p className="text-base font-semibold">{formatINR(item.line_total)}</p>
                      {item.discount_price !== null && item.discount_price < item.base_price && (
                        <p className="text-xs text-[#8D877B] line-through">{formatINR(item.base_price * item.quantity)}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => removeItem(item.id, item.variant_id)}
                      className="p-2 rounded-full hover:bg-[#FDF2F2] text-[#787368] hover:text-[#9B2C2C]"
                      aria-label="Remove item"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        <aside className="lg:col-span-4">
          <div className="p-6 rounded-2xl bg-white border border-[#E6E2D8] space-y-5 sticky top-24">
            <h2 className="font-editorial text-2xl font-semibold">Order Summary</h2>

            {pricing.appliedCoupon ? (
              <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#F2F6EE] border border-[#C8DBC0] text-xs">
                <span className="flex items-center gap-1.5 text-[#2E5E24] font-semibold">
                  <Tag size={14} /> {pricing.appliedCoupon.code} (-{formatINR(pricing.couponDiscount)})
                </span>
                <button type="button" onClick={clearCoupon} className="underline text-[#596852]">
                  Remove
                </button>
              </div>
            ) : (
              <form onSubmit={handleApplyCoupon} className="space-y-2">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                    placeholder="Coupon code (WELCOME15)"
                    className="flex-1 px-3 py-2 text-xs border border-[#DCD7CC] rounded-xl focus:outline-none focus:border-[#141413]"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-4 py-2 rounded-xl border border-[#141413] text-xs font-semibold hover:bg-[#141413] hover:text-white transition-colors"
                  >
                    Apply
                  </button>
                </div>
                <p className="text-[11px] text-[#787368]">Try WELCOME15, ATELIER500, or SEASON20</p>
              </form>
            )}

            <div className="space-y-2 text-xs text-[#59554C] border-t border-[#ECE8DF] pt-4">
              <div className="flex justify-between">
                <span>MRP Total</span>
                <span className="tabular-nums">{formatINR(pricing.mrpSubtotal)}</span>
              </div>
              {pricing.itemDiscount > 0 && (
                <div className="flex justify-between text-[#2E5E24]">
                  <span>Catalog Discount</span>
                  <span className="tabular-nums">-{formatINR(pricing.itemDiscount)}</span>
                </div>
              )}
              {pricing.couponDiscount > 0 && (
                <div className="flex justify-between text-[#2E5E24]">
                  <span>Coupon Savings</span>
                  <span className="tabular-nums">-{formatINR(pricing.couponDiscount)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Shipping</span>
                <span className="tabular-nums">{pricing.shippingFee === 0 ? 'Complimentary' : formatINR(pricing.shippingFee)}</span>
              </div>
              <div className="flex justify-between">
                <span>GST (5%)</span>
                <span className="tabular-nums">{formatINR(pricing.taxAmount)}</span>
              </div>
              <div className="flex justify-between text-base font-semibold text-[#141413] pt-3 border-t border-[#ECE8DF]">
                <span>Total Payable</span>
                <span className="tabular-nums">{formatINR(pricing.totalAmount)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigate('/checkout')}
              className="w-full py-3.5 rounded-full bg-[#141413] text-white text-xs font-semibold uppercase tracking-wider flex items-center justify-center gap-2 hover:bg-[#2C2B28] transition-colors"
            >
              Proceed to Checkout <ArrowRight size={15} />
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
