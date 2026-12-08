import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Package, Truck, XCircle, RotateCcw, CheckCircle2, X } from 'lucide-react';
import { apiFetch, formatINR } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import type { Order, OrderItem } from '../types';

const TRACKING_STEPS: Order['status'][] = ['Confirmed', 'Packed', 'Shipped', 'Out for Delivery', 'Delivered'];
const RETURN_REASONS = [
  'Size / Fit Issue',
  'Defective or Damaged',
  'Wrong Item Delivered',
  'Quality Not as Expected',
  'Changed Mind'
];

export default function OrdersPage() {
  const { user, loading: authLoading } = useAuth();
  const { showToast } = useCart();
  const navigate = useNavigate();

  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  // Return modal state
  const [returnTarget, setReturnTarget] = useState<{ order: Order; item: OrderItem } | null>(null);
  const [returnReason, setReturnReason] = useState(RETURN_REASONS[0]);
  const [returnQty, setReturnQty] = useState(1);
  const [returnDetails, setReturnDetails] = useState('');
  const [submittingReturn, setSubmittingReturn] = useState(false);

  const loadOrders = async () => {
    setLoading(true);
    try {
      const data = await apiFetch<{ orders: Order[] }>('/orders');
      setOrders(data.orders);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/login?redirect=/orders');
    } else if (user) {
      loadOrders();
    }
  }, [user, authLoading, navigate]);

  const handleCancelOrder = async (orderId: number) => {
    if (!window.confirm('Cancel this order? Stock will be restored automatically.')) return;
    try {
      await apiFetch(`/orders/${orderId}/cancel`, {
        method: 'POST',
        body: JSON.stringify({ reason: 'Cancelled by customer from Order History' })
      });
      showToast('Order cancelled & stock restored');
      await loadOrders();
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleReturnSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!returnTarget) return;
    setSubmittingReturn(true);
    try {
      await apiFetch(`/orders/${returnTarget.order.id}/returns`, {
        method: 'POST',
        body: JSON.stringify({
          orderItemId: returnTarget.item.id,
          quantity: returnQty,
          reason: returnReason,
          details: returnDetails
        })
      });
      showToast('Return request submitted for review');
      setReturnTarget(null);
      setReturnDetails('');
      await loadOrders();
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setSubmittingReturn(false);
    }
  };

  if (!user) return null;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="pb-6 border-b border-[#E6E2D8]">
        <p className="text-xs uppercase tracking-[0.2em] text-[#8E6B47] font-semibold">Client Ledger</p>
        <h1 className="font-editorial text-4xl font-semibold mt-1">Orders, Tracking &amp; Returns</h1>
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((n) => (
            <div key={n} className="h-44 rounded-2xl bg-[#ECE8DF] animate-pulse" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="text-center py-20 bg-[#F3F1EC] rounded-2xl border border-[#E6E2D8] space-y-3">
          <Package size={28} className="mx-auto text-[#787368]" />
          <h2 className="font-editorial text-2xl font-semibold">No Orders Yet</h2>
          <Link to="/catalogue" className="inline-block px-5 py-2 rounded-full bg-[#141413] text-white text-xs font-semibold">
            Explore Collection
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          {orders.map((order) => {
            const stepIndex = TRACKING_STEPS.indexOf(order.status);
            const canCancel = ['Confirmed', 'Packed'].includes(order.status);

            return (
              <div key={order.id} className="rounded-2xl bg-white border border-[#E6E2D8] overflow-hidden">
                {/* Order Header */}
                <div className="px-6 py-4 bg-[#F7F5F0] border-b border-[#E6E2D8] flex flex-wrap items-center justify-between gap-4 text-xs">
                  <div className="flex flex-wrap items-center gap-5">
                    <div>
                      <span className="text-[#787368] block">Order No.</span>
                      <strong className="text-[#141413]">{order.order_number}</strong>
                    </div>
                    <div>
                      <span className="text-[#787368] block">Placed</span>
                      <strong className="text-[#141413]">
                        {new Date(order.created_at).toLocaleDateString('en-IN', { dateStyle: 'medium' })}
                      </strong>
                    </div>
                    <div>
                      <span className="text-[#787368] block">Total</span>
                      <strong className="text-[#141413] tabular-nums">{formatINR(order.total_amount)}</strong>
                    </div>
                    {order.tracking_number && (
                      <div>
                        <span className="text-[#787368] block">Tracking</span>
                        <span className="font-mono text-[#4A4740]">{order.tracking_number}</span>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2.5">
                    <span
                      className={`px-3 py-1 rounded-full font-semibold ${
                        order.status === 'Cancelled'
                          ? 'bg-[#FDF2F2] text-[#9B2C2C]'
                          : order.status === 'Delivered'
                          ? 'bg-[#F2F6EE] text-[#2E5E24]'
                          : 'bg-[#F3ECE1] text-[#8E6B47]'
                      }`}
                    >
                      {order.status}
                    </span>

                    {canCancel && (
                      <button
                        type="button"
                        onClick={() => handleCancelOrder(order.id)}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-[#E5B8B8] text-[#9B2C2C] hover:bg-[#FDF2F2] font-medium"
                      >
                        <XCircle size={13} /> Cancel Order
                      </button>
                    )}
                  </div>
                </div>

                {/* Tracking Progress Bar */}
                {order.status !== 'Cancelled' && (
                  <div className="px-6 py-4 border-b border-[#F0EDE5]">
                    <div className="flex items-center justify-between gap-2 overflow-x-auto">
                      {TRACKING_STEPS.map((step, idx) => {
                        const completed = idx <= stepIndex;
                        return (
                          <div key={step} className="flex items-center gap-2 min-w-fit">
                            <span
                              className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-semibold ${
                                completed ? 'bg-[#141413] text-white' : 'bg-[#ECE8DF] text-[#8B8579]'
                              }`}
                            >
                              {completed ? <CheckCircle2 size={13} /> : idx + 1}
                            </span>
                            <span className={`text-xs ${completed ? 'font-semibold text-[#141413]' : 'text-[#8B8579]'}`}>
                              {step}
                            </span>
                            {idx < TRACKING_STEPS.length - 1 && (
                              <span className={`hidden sm:inline-block w-8 h-px ${idx < stepIndex ? 'bg-[#141413]' : 'bg-[#DFDAD0]'}`} />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Items */}
                <div className="p-6 space-y-4">
                  {order.items.map((item) => {
                    const existingReturns = order.returns?.filter((r) => r.order_item_id === item.id) || [];
                    const returnedQty = existingReturns
                      .filter((r) => r.status !== 'Rejected')
                      .reduce((s, r) => s + r.quantity, 0);
                    const canReturn = order.status === 'Delivered' && returnedQty < item.quantity;

                    return (
                      <div key={item.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 last:pb-0 border-b last:border-b-0 border-[#F0EDE5]">
                        <div className="flex items-center gap-4">
                          <img
                            src={item.image_url}
                            alt={item.product_name}
                            className="w-16 h-20 object-cover rounded-xl border border-[#E6E2D8]"
                          />
                          <div>
                            <p className="text-xs uppercase tracking-wider text-[#8E6B47] font-semibold">{item.brand}</p>
                            <p className="text-sm font-semibold text-[#141413]">{item.product_name}</p>
                            <p className="text-xs text-[#6B665D]">
                              Size: {item.size} · {item.color_name} · Qty: {item.quantity}
                            </p>
                            <p className="text-xs font-semibold mt-1 tabular-nums">{formatINR(item.line_total)}</p>
                          </div>
                        </div>

                        <div className="flex flex-col items-start sm:items-end gap-2">
                          {canReturn && (
                            <button
                              type="button"
                              onClick={() => {
                                setReturnTarget({ order, item });
                                setReturnQty(1);
                                setReturnReason(RETURN_REASONS[0]);
                              }}
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-[#141413] text-xs font-semibold hover:bg-[#141413] hover:text-white transition-colors"
                            >
                              <RotateCcw size={13} /> Request Return
                            </button>
                          )}

                          {existingReturns.map((ret) => (
                            <div
                              key={ret.id}
                              className="px-3 py-2 rounded-xl bg-[#F7F5F0] border border-[#E6E2D8] text-[11px] space-y-0.5 text-left sm:text-right"
                            >
                              <p className="font-semibold text-[#141413]">
                                {ret.return_number} · {ret.status}
                              </p>
                              <p className="text-[#6B665D]">Reason: {ret.reason}</p>
                              <p className="text-[#8E6B47] font-medium">
                                Refund: {ret.refund_status} ({formatINR(ret.refund_amount)})
                              </p>
                              {ret.admin_note && <p className="text-[#59554C] italic">Note: {ret.admin_note}</p>}
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Return Request Modal */}
      {returnTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/50 backdrop-blur-xs" onClick={() => setReturnTarget(null)} />
          <form
            onSubmit={handleReturnSubmit}
            className="relative bg-[#FAF9F6] rounded-2xl max-w-md w-full p-6 shadow-2xl border border-[#E6E2D8] z-10 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#E6E2D8]">
              <h3 className="font-editorial text-2xl font-semibold">Submit Return Request</h3>
              <button type="button" onClick={() => setReturnTarget(null)}>
                <X size={18} />
              </button>
            </div>

            <div className="flex items-center gap-3 p-3 rounded-xl bg-white border border-[#E6E2D8]">
              <img src={returnTarget.item.image_url} alt="" className="w-12 h-14 object-cover rounded-lg" />
              <div className="text-xs">
                <p className="font-semibold text-[#141413]">{returnTarget.item.product_name}</p>
                <p className="text-[#6B665D]">{returnTarget.item.size} · {returnTarget.item.color_name}</p>
              </div>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-medium mb-1">Return Reason</label>
                <select
                  value={returnReason}
                  onChange={(e) => setReturnReason(e.target.value)}
                  className="w-full px-3 py-2.5 bg-white border border-[#DCD7CC] rounded-xl"
                >
                  {RETURN_REASONS.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-medium mb-1">Quantity to Return</label>
                <input
                  type="number"
                  min={1}
                  max={returnTarget.item.quantity}
                  value={returnQty}
                  onChange={(e) => setReturnQty(Number(e.target.value))}
                  className="w-full px-3 py-2.5 bg-white border border-[#DCD7CC] rounded-xl"
                />
              </div>

              <div>
                <label className="block font-medium mb-1">Additional Details</label>
                <textarea
                  rows={3}
                  value={returnDetails}
                  onChange={(e) => setReturnDetails(e.target.value)}
                  placeholder="Optional details about fit or issue..."
                  className="w-full px-3 py-2.5 bg-white border border-[#DCD7CC] rounded-xl"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setReturnTarget(null)}
                className="px-4 py-2 rounded-full border border-[#D8D3C8] text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingReturn}
                className="px-5 py-2 rounded-full bg-[#141413] text-white text-xs font-semibold"
              >
                {submittingReturn ? 'Submitting...' : 'Submit Return'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
