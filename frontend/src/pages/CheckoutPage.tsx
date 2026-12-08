import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MapPin, Plus, ShieldCheck, AlertCircle, Tag, CreditCard } from 'lucide-react';
import { apiFetch, formatINR } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import RazorpayTestModal from '../components/RazorpayTestModal';
import type { Address, Order } from '../types';

declare global {
  interface Window {
    Razorpay?: any;
  }
}

export default function CheckoutPage() {
  const { user, addresses, refreshProfile, loading: authLoading } = useAuth();
  const { items, pricing, couponCode, applyCoupon, clearCoupon, refreshCart, showToast } = useCart();
  const navigate = useNavigate();

  const [selectedAddressId, setSelectedAddressId] = useState<number | null>(null);
  const [showNewAddressForm, setShowNewAddressForm] = useState(false);
  const [newAddress, setNewAddress] = useState({
    label: 'Home',
    full_name: '',
    phone: '',
    line1: '',
    line2: '',
    city: '',
    state: '',
    postal_code: '',
    country: 'India',
    is_default: true
  });

  const [couponInput, setCouponInput] = useState('');
  const [paying, setPaying] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);

  // Razorpay test modal state
  const [rzpSession, setRzpSession] = useState<{
    razorpayOrderId: string;
    amountPaise: number;
    keyId: string;
    demoMode: boolean;
  } | null>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/login?redirect=/checkout');
    }
  }, [authLoading, user, navigate]);

  useEffect(() => {
    if (addresses.length > 0 && !selectedAddressId) {
      const def = addresses.find((a) => a.is_default === 1) || addresses[0];
      setSelectedAddressId(def.id);
    } else if (addresses.length === 0) {
      setShowNewAddressForm(true);
    }
  }, [addresses, selectedAddressId]);

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ address: Address }>('/auth/addresses', {
        method: 'POST',
        body: JSON.stringify(newAddress)
      });
      await refreshProfile();
      setSelectedAddressId(res.address.id);
      setShowNewAddressForm(false);
      showToast('Shipping address saved');
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponInput.trim()) return;
    try {
      await applyCoupon(couponInput.trim());
      setCouponInput('');
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const verifyPaymentOnBackend = async (payload: {
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
  }) => {
    const res = await apiFetch<{ verified: boolean; order: Order }>('/payments/verify', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    setRzpSession(null);
    await refreshCart(null);
    showToast('Payment verified & order confirmed!');
    navigate(`/order-confirmation/${res.order.id}`, { state: { order: res.order } });
  };

  const handleStartPayment = async () => {
    if (!selectedAddressId) {
      showToast('Please select or add a shipping address first', 'error');
      return;
    }
    setPaymentError(null);
    setPaying(true);

    try {
      const session = await apiFetch<{
        razorpayOrderId: string;
        amountPaise: number;
        currency: string;
        keyId: string;
        demoMode: boolean;
      }>('/payments/create-order', {
        method: 'POST',
        body: JSON.stringify({
          addressId: selectedAddressId,
          couponCode
        })
      });

      if (!session.demoMode && window.Razorpay) {
        const rzp = new window.Razorpay({
          key: session.keyId,
          amount: session.amountPaise,
          currency: session.currency,
          name: 'Atelier Vera',
          description: 'Apparel Order Checkout',
          order_id: session.razorpayOrderId,
          prefill: {
            name: user?.name,
            email: user?.email,
            contact: user?.phone
          },
          handler: async (response: any) => {
            try {
              await verifyPaymentOnBackend({
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature
              });
            } catch (err: any) {
              setPaymentError(err.message);
            }
          },
          modal: {
            ondismiss: async () => {
              await apiFetch('/payments/failure', {
                method: 'POST',
                body: JSON.stringify({
                  razorpay_order_id: session.razorpayOrderId,
                  reason: 'Checkout dismissed by customer'
                })
              }).catch(() => {});
              setPaymentError('Payment was cancelled before completion. No order was created.');
            }
          }
        });

        rzp.on('payment.failed', async (resp: any) => {
          const reason = resp?.error?.description || 'Razorpay payment failed';
          await apiFetch('/payments/failure', {
            method: 'POST',
            body: JSON.stringify({
              razorpay_order_id: session.razorpayOrderId,
              razorpay_payment_id: resp?.error?.metadata?.payment_id || null,
              reason
            })
          }).catch(() => {});
          setPaymentError(reason);
        });

        rzp.open();
      } else {
        setRzpSession({
          razorpayOrderId: session.razorpayOrderId,
          amountPaise: session.amountPaise,
          keyId: session.keyId,
          demoMode: session.demoMode
        });
      }
    } catch (err: any) {
      setPaymentError(err.message);
    } finally {
      setPaying(false);
    }
  };

  if (items.length === 0) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-24 text-center space-y-4">
        <h1 className="font-editorial text-3xl font-semibold">Nothing to Checkout</h1>
        <p className="text-sm text-[#6B665D]">Your shopping bag is currently empty.</p>
        <Link to="/catalogue" className="inline-block px-6 py-2.5 rounded-full bg-[#141413] text-white text-xs font-semibold">
          Browse Catalogue
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="pb-6 border-b border-[#E6E2D8]">
        <p className="text-xs uppercase tracking-[0.2em] text-[#8E6B47] font-semibold">Secure Checkout</p>
        <h1 className="font-editorial text-4xl font-semibold mt-1">Shipping &amp; Payment</h1>
      </div>

      {paymentError && (
        <div className="mt-6 p-4 rounded-xl bg-[#FDF2F2] border border-[#F5C6C6] text-[#8F2D2D] text-sm flex items-start gap-3">
          <AlertCircle size={18} className="shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Payment Incomplete — Order Not Created</p>
            <p className="text-xs mt-0.5">{paymentError} Your bag and inventory have been preserved; you can retry below.</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 pt-8">
        {/* Left: Shipping Address Management */}
        <div className="lg:col-span-7 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="font-editorial text-2xl font-semibold flex items-center gap-2">
              <MapPin size={19} className="text-[#8E6B47]" /> Shipping Address
            </h2>
            <button
              type="button"
              onClick={() => setShowNewAddressForm(!showNewAddressForm)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8E6B47] hover:underline"
            >
              <Plus size={14} /> {showNewAddressForm ? 'Cancel New Address' : 'Add New Address'}
            </button>
          </div>

          {addresses.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {addresses.map((addr) => {
                const active = selectedAddressId === addr.id;
                return (
                  <button
                    key={addr.id}
                    type="button"
                    onClick={() => setSelectedAddressId(addr.id)}
                    className={`text-left p-4 rounded-2xl border transition-all ${
                      active ? 'border-[#141413] bg-white shadow-sm ring-1 ring-[#141413]' : 'border-[#E2DDD2] bg-white/60 hover:border-[#8D877B]'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="px-2 py-0.5 rounded bg-[#F3F1EC] text-[10px] font-semibold uppercase tracking-wider">
                        {addr.label}
                      </span>
                      {addr.is_default === 1 && <span className="text-[10px] text-[#8E6B47] font-semibold">Default</span>}
                    </div>
                    <p className="text-sm font-semibold">{addr.full_name}</p>
                    <p className="text-xs text-[#59554C] mt-1">{addr.line1}{addr.line2 ? `, ${addr.line2}` : ''}</p>
                    <p className="text-xs text-[#59554C]">{addr.city}, {addr.state} — {addr.postal_code}</p>
                    <p className="text-xs text-[#787368] mt-1">{addr.phone}</p>
                  </button>
                );
              })}
            </div>
          )}

          {showNewAddressForm && (
            <form onSubmit={handleSaveAddress} className="p-6 rounded-2xl bg-white border border-[#E6E2D8] space-y-4">
              <h3 className="text-sm font-semibold">New Delivery Address</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <input
                  required
                  placeholder="Address Label (e.g. Home, Work)"
                  value={newAddress.label}
                  onChange={(e) => setNewAddress({ ...newAddress, label: e.target.value })}
                  className="px-3 py-2.5 border border-[#DCD7CC] rounded-xl"
                />
                <input
                  required
                  placeholder="Recipient Full Name"
                  value={newAddress.full_name}
                  onChange={(e) => setNewAddress({ ...newAddress, full_name: e.target.value })}
                  className="px-3 py-2.5 border border-[#DCD7CC] rounded-xl"
                />
                <input
                  required
                  placeholder="Phone Number"
                  value={newAddress.phone}
                  onChange={(e) => setNewAddress({ ...newAddress, phone: e.target.value })}
                  className="px-3 py-2.5 border border-[#DCD7CC] rounded-xl"
                />
                <input
                  required
                  placeholder="Postal Code (PIN)"
                  value={newAddress.postal_code}
                  onChange={(e) => setNewAddress({ ...newAddress, postal_code: e.target.value })}
                  className="px-3 py-2.5 border border-[#DCD7CC] rounded-xl"
                />
                <input
                  required
                  placeholder="Address Line 1"
                  value={newAddress.line1}
                  onChange={(e) => setNewAddress({ ...newAddress, line1: e.target.value })}
                  className="sm:col-span-2 px-3 py-2.5 border border-[#DCD7CC] rounded-xl"
                />
                <input
                  placeholder="Address Line 2 / Landmark (optional)"
                  value={newAddress.line2}
                  onChange={(e) => setNewAddress({ ...newAddress, line2: e.target.value })}
                  className="sm:col-span-2 px-3 py-2.5 border border-[#DCD7CC] rounded-xl"
                />
                <input
                  required
                  placeholder="City"
                  value={newAddress.city}
                  onChange={(e) => setNewAddress({ ...newAddress, city: e.target.value })}
                  className="px-3 py-2.5 border border-[#DCD7CC] rounded-xl"
                />
                <input
                  required
                  placeholder="State"
                  value={newAddress.state}
                  onChange={(e) => setNewAddress({ ...newAddress, state: e.target.value })}
                  className="px-3 py-2.5 border border-[#DCD7CC] rounded-xl"
                />
              </div>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-full bg-[#141413] text-white text-xs font-semibold hover:bg-[#2C2B28]"
              >
                Save &amp; Select Address
              </button>
            </form>
          )}
        </div>

        {/* Right: Order & Payment Summary */}
        <div className="lg:col-span-5">
          <div className="p-6 rounded-2xl bg-white border border-[#E6E2D8] space-y-5 sticky top-24">
            <h2 className="font-editorial text-2xl font-semibold">Order Review</h2>

            <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
              {items.map((item) => (
                <div key={item.variant_id} className="flex items-center gap-3 text-xs">
                  <img src={item.image_url} alt={item.name} className="w-12 h-16 object-cover rounded-lg border border-[#E6E2D8]" />
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-[#141413] truncate">{item.name}</p>
                    <p className="text-[#787368]">{item.size} · {item.color_name} × {item.quantity}</p>
                  </div>
                  <span className="font-semibold tabular-nums">{formatINR(item.line_total)}</span>
                </div>
              ))}
            </div>

            {pricing.appliedCoupon ? (
              <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#F2F6EE] border border-[#C8DBC0] text-xs">
                <span className="flex items-center gap-1.5 text-[#2E5E24] font-semibold">
                  <Tag size={13} /> {pricing.appliedCoupon.code} (-{formatINR(pricing.couponDiscount)})
                </span>
                <button type="button" onClick={clearCoupon} className="underline text-[#596852]">Remove</button>
              </div>
            ) : (
              <form onSubmit={handleApplyCoupon} className="flex gap-2">
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  placeholder="Apply coupon (WELCOME15)"
                  className="flex-1 px-3 py-2 text-xs border border-[#DCD7CC] rounded-xl"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl border border-[#141413] text-xs font-semibold hover:bg-[#141413] hover:text-white"
                >
                  Apply
                </button>
              </form>
            )}

            <div className="space-y-2 text-xs text-[#59554C] border-t border-[#ECE8DF] pt-4">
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
                <span>GST (5%)</span>
                <span className="tabular-nums">{formatINR(pricing.taxAmount)}</span>
              </div>
              <div className="flex justify-between text-base font-semibold text-[#141413] pt-3 border-t border-[#ECE8DF]">
                <span>Grand Total</span>
                <span className="tabular-nums">{formatINR(pricing.totalAmount)}</span>
              </div>
            </div>

            <button
              type="button"
              disabled={paying || !selectedAddressId}
              onClick={handleStartPayment}
              className="w-full py-3.5 rounded-full bg-[#141413] text-white text-xs font-semibold uppercase tracking-wider flex items-center justify-center gap-2 hover:bg-[#2C2B28] transition-colors disabled:opacity-50"
            >
              <CreditCard size={16} />
              {paying ? 'Creating Razorpay Session...' : `Pay ${formatINR(pricing.totalAmount)} via Razorpay`}
            </button>

            <p className="text-[11px] text-[#787368] flex items-center justify-center gap-1.5">
              <ShieldCheck size={14} className="text-[#2E5E24]" />
              Razorpay Test Mode · Order created only after backend verification
            </p>
          </div>
        </div>
      </div>

      {rzpSession && user && (
        <RazorpayTestModal
          open={true}
          razorpayOrderId={rzpSession.razorpayOrderId}
          amountPaise={rzpSession.amountPaise}
          customerName={user.name}
          customerEmail={user.email}
          onSimulateSuccess={async () => {
            try {
              const auth = await apiFetch<{
                razorpay_order_id: string;
                razorpay_payment_id: string;
                razorpay_signature: string;
              }>('/payments/demo-authorize', {
                method: 'POST',
                body: JSON.stringify({ razorpay_order_id: rzpSession.razorpayOrderId })
              });
              await verifyPaymentOnBackend(auth);
            } catch (err: any) {
              setRzpSession(null);
              setPaymentError(err.message);
            }
          }}
          onSimulateFailure={async (reason) => {
            await apiFetch('/payments/failure', {
              method: 'POST',
              body: JSON.stringify({
                razorpay_order_id: rzpSession.razorpayOrderId,
                reason
              })
            }).catch(() => {});
            setRzpSession(null);
            setPaymentError(reason);
          }}
          onClose={async () => {
            await apiFetch('/payments/failure', {
              method: 'POST',
              body: JSON.stringify({
                razorpay_order_id: rzpSession.razorpayOrderId,
                reason: 'Payment modal closed before completion'
              })
            }).catch(() => {});
            setRzpSession(null);
            setPaymentError('Payment was cancelled before completion. No order was created.');
          }}
        />
      )}
    </div>
  );
}
