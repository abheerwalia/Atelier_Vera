import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { CheckCircle2, Package, ArrowRight, ShieldCheck } from 'lucide-react';
import { apiFetch, formatINR } from '../lib/api';
import type { Order } from '../types';

export default function OrderConfirmationPage() {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const stateOrder = (location.state as { order?: Order } | null)?.order;
  const [order, setOrder] = useState<Order | null>(stateOrder || null);

  useEffect(() => {
    if (!order && id) {
      apiFetch<{ order: Order }>(`/orders/${id}`)
        .then((res) => setOrder(res.order))
        .catch(() => {});
    }
  }, [id, order]);

  if (!order) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-24 text-center">
        <p className="text-sm text-[#6B665D]">Loading order confirmation...</p>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-14 space-y-8">
      <div className="p-8 rounded-3xl bg-white border border-[#E6E2D8] text-center space-y-3 shadow-xs">
        <div className="w-14 h-14 rounded-full bg-[#F2F6EE] text-[#2E5E24] mx-auto flex items-center justify-center">
          <CheckCircle2 size={30} />
        </div>
        <p className="text-xs uppercase tracking-[0.2em] text-[#8E6B47] font-semibold">Payment Verified &amp; Order Confirmed</p>
        <h1 className="font-editorial text-4xl font-semibold">Thank You for Your Order</h1>
        <p className="text-sm text-[#59554C]">
          Order <strong className="text-[#141413]">{order.order_number}</strong> has been confirmed and inventory has been allocated.
        </p>

        <div className="inline-flex flex-wrap items-center justify-center gap-4 pt-3 text-xs text-[#6B665D]">
          <span className="px-3 py-1 rounded-full bg-[#F3F1EC]">
            Tracking: <strong className="text-[#141413]">{order.tracking_number}</strong>
          </span>
          <span className="px-3 py-1 rounded-full bg-[#F2F6EE] text-[#2E5E24] inline-flex items-center gap-1">
            <ShieldCheck size={13} /> Razorpay ID: {order.razorpay_payment_id}
          </span>
        </div>
      </div>

      <div className="p-6 rounded-2xl bg-white border border-[#E6E2D8] space-y-5">
        <h2 className="font-editorial text-2xl font-semibold flex items-center gap-2">
          <Package size={18} className="text-[#8E6B47]" /> Ordered Pieces
        </h2>

        <div className="divide-y divide-[#ECE8DF]">
          {order.items.map((item) => (
            <div key={item.id} className="py-3.5 flex items-center gap-4 text-sm">
              <img src={item.image_url} alt={item.product_name} className="w-14 h-18 object-cover rounded-lg border border-[#E6E2D8]" />
              <div className="flex-1">
                <p className="font-medium text-[#141413]">{item.product_name}</p>
                <p className="text-xs text-[#787368]">{item.size} · {item.color_name} · Qty {item.quantity}</p>
              </div>
              <span className="font-semibold tabular-nums">{formatINR(item.line_total)}</span>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-4 border-t border-[#ECE8DF] text-xs">
          <div>
            <p className="uppercase tracking-wider text-[#787368] font-semibold mb-1.5">Shipping To</p>
            <p className="font-semibold text-[#141413]">{order.shipping_address.full_name}</p>
            <p className="text-[#59554C]">{order.shipping_address.line1}</p>
            <p className="text-[#59554C]">
              {order.shipping_address.city}, {order.shipping_address.state} — {order.shipping_address.postal_code}
            </p>
            <p className="text-[#59554C] mt-0.5">{order.shipping_address.phone}</p>
          </div>
          <div className="space-y-1.5 text-[#59554C]">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span className="tabular-nums">{formatINR(order.subtotal)}</span>
            </div>
            {order.coupon_discount > 0 && (
              <div className="flex justify-between text-[#2E5E24]">
                <span>Coupon ({order.coupon_code})</span>
                <span className="tabular-nums">-{formatINR(order.coupon_discount)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span>Shipping</span>
              <span className="tabular-nums">{order.shipping_fee === 0 ? 'Complimentary' : formatINR(order.shipping_fee)}</span>
            </div>
            <div className="flex justify-between">
              <span>GST</span>
              <span className="tabular-nums">{formatINR(order.tax_amount)}</span>
            </div>
            <div className="flex justify-between text-sm font-semibold text-[#141413] pt-2 border-t border-[#ECE8DF]">
              <span>Total Paid</span>
              <span className="tabular-nums">{formatINR(order.total_amount)}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap justify-center gap-3">
        <Link
          to="/orders"
          className="px-6 py-3 rounded-full bg-[#141413] text-white text-xs font-semibold uppercase tracking-wider inline-flex items-center gap-2"
        >
          Track Order in History <ArrowRight size={14} />
        </Link>
        <Link
          to="/catalogue"
          className="px-6 py-3 rounded-full border border-[#141413] text-xs font-semibold uppercase tracking-wider hover:bg-[#EFECE4]"
        >
          Continue Shopping
        </Link>
      </div>
    </div>
  );
}
