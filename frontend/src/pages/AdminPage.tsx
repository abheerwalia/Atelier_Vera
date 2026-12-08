import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Package,
  Boxes,
  ShoppingCart,
  Tag,
  RotateCcw,
  AlertTriangle,
  Plus,
  Trash2,
  CheckCircle2,
  XCircle,
  Edit3,
  Users
} from 'lucide-react';
import { apiFetch, formatINR } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import type { Coupon, Order, Product, ProductVariant, ReturnRequest } from '../types';

type AdminTab = 'analytics' | 'products' | 'inventory' | 'orders' | 'coupons' | 'returns';

export default function AdminPage() {
  const { user, loading: authLoading } = useAuth();
  const { showToast } = useCart();
  const navigate = useNavigate();

  const [tab, setTab] = useState<AdminTab>('analytics');
  const [analytics, setAnalytics] = useState<any>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [inventory, setInventory] = useState<{
    variants: (ProductVariant & { product_name: string; brand: string; category: string; is_active: number })[];
    lowStock: any[];
    transactions: any[];
  }>({ variants: [], lowStock: [], transactions: [] });
  const [orders, setOrders] = useState<Order[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [returns, setReturns] = useState<ReturnRequest[]>([]);

  // New Product Form
  const [showProductForm, setShowProductForm] = useState(false);
  const [newProd, setNewProd] = useState({
    name: '',
    brand: 'Atelier Vera',
    category: 'women',
    subcategory: 'Outerwear',
    base_price: '',
    discount_price: '',
    description: '',
    imageUrl: '/images/women-blazer.jpg',
    size: 'M',
    color_name: 'Charcoal',
    color_hex: '#2C2C2A',
    stock: '12'
  });

  // Edit product modal
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  // Coupon Form
  const [newCoupon, setNewCoupon] = useState({
    code: '',
    description: '',
    discount_type: 'percent' as 'percent' | 'flat',
    discount_value: '10',
    min_order_amount: '1500',
    max_discount_amount: '1000'
  });

  const isSoleAdmin = user?.role === 'admin' && user?.email.toLowerCase() === 'abheerwalia11@gmail.com';

  useEffect(() => {
    if (!authLoading && !isSoleAdmin) {
      navigate('/login?redirect=/admin');
    }
  }, [isSoleAdmin, authLoading, navigate]);

  const loadAll = async () => {
    try {
      const [aRes, pRes, iRes, oRes, cRes, coupRes, rRes] = await Promise.all([
        apiFetch<any>('/admin/analytics'),
        apiFetch<{ products: Product[] }>('/admin/products'),
        apiFetch<any>('/admin/inventory'),
        apiFetch<{ orders: Order[] }>('/admin/orders'),
        apiFetch<{ customers: any[] }>('/admin/customers'),
        apiFetch<{ coupons: Coupon[] }>('/admin/coupons'),
        apiFetch<{ returns: ReturnRequest[] }>('/admin/returns')
      ]);
      setAnalytics(aRes);
      setProducts(pRes.products);
      setInventory(iRes);
      setOrders(oRes.orders);
      setCustomers(cRes.customers);
      setCoupons(coupRes.coupons);
      setReturns(rRes.returns);
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  useEffect(() => {
    if (isSoleAdmin) {
      loadAll();
    }
  }, [isSoleAdmin]);

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/admin/products', {
        method: 'POST',
        body: JSON.stringify({
          name: newProd.name,
          brand: newProd.brand,
          category: newProd.category,
          subcategory: newProd.subcategory,
          base_price: Number(newProd.base_price),
          discount_price: newProd.discount_price ? Number(newProd.discount_price) : null,
          description: newProd.description,
          images: [newProd.imageUrl],
          variants: [
            {
              size: newProd.size,
              color_name: newProd.color_name,
              color_hex: newProd.color_hex,
              stock: Number(newProd.stock)
            }
          ]
        })
      });
      showToast('Product created with initial inventory');
      setShowProductForm(false);
      setNewProd({ ...newProd, name: '', base_price: '', discount_price: '', description: '' });
      await loadAll();
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleSaveEditProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    try {
      await apiFetch(`/admin/products/${editingProduct.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          name: editingProduct.name,
          brand: editingProduct.brand,
          base_price: Number(editingProduct.base_price),
          discount_price: editingProduct.discount_price ? Number(editingProduct.discount_price) : null,
          is_active: Boolean(editingProduct.is_active),
          is_new_arrival: Boolean(editingProduct.is_new_arrival),
          is_trending: Boolean(editingProduct.is_trending)
        })
      });
      showToast('Product updated');
      setEditingProduct(null);
      await loadAll();
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleDeleteProduct = async (productId: number) => {
    if (!window.confirm('Delete or archive this product?')) return;
    try {
      const res = await apiFetch<{ message?: string }>(`/admin/products/${productId}`, { method: 'DELETE' });
      showToast(res.message || 'Product deleted');
      await loadAll();
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleRestockVariant = async (variantId: number, delta: number) => {
    try {
      await apiFetch(`/admin/inventory/variants/${variantId}`, {
        method: 'PATCH',
        body: JSON.stringify({ delta, note: `Admin restock (${delta > 0 ? `+${delta}` : delta})` })
      });
      showToast('Inventory updated');
      await loadAll();
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleOrderStatus = async (orderId: number, status: string) => {
    try {
      await apiFetch(`/admin/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status })
      });
      showToast(`Order marked ${status}`);
      await loadAll();
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/admin/coupons', {
        method: 'POST',
        body: JSON.stringify({
          ...newCoupon,
          discount_value: Number(newCoupon.discount_value),
          min_order_amount: Number(newCoupon.min_order_amount),
          max_discount_amount: newCoupon.max_discount_amount ? Number(newCoupon.max_discount_amount) : null
        })
      });
      showToast('Coupon created');
      setNewCoupon({ ...newCoupon, code: '', description: '' });
      await loadAll();
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleToggleCoupon = async (coupon: Coupon) => {
    await apiFetch(`/admin/coupons/${coupon.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ is_active: coupon.is_active !== 1 })
    });
    showToast(`Coupon ${coupon.code} ${coupon.is_active === 1 ? 'disabled' : 'activated'}`);
    await loadAll();
  };

  const handleReturnAction = async (returnId: number, payload: { action?: string; refund_status?: string }) => {
    try {
      await apiFetch(`/admin/returns/${returnId}`, {
        method: 'PATCH',
        body: JSON.stringify(payload)
      });
      showToast('Return & refund status updated');
      await loadAll();
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  if (!isSoleAdmin) return null;

  const maxDayRev = Math.max(...(analytics?.revenueByDay?.map((d: any) => d.revenue) || [1]), 1);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#E6E2D8]">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-[#8E6B47] font-semibold">Atelier Operations</p>
          <h1 className="font-editorial text-4xl font-semibold mt-1">Admin Command Console</h1>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { id: 'analytics', label: 'Analytics', icon: BarChart3 },
            { id: 'products', label: 'Products', icon: Package },
            { id: 'inventory', label: `Inventory (${inventory.lowStock.length} Low)`, icon: Boxes },
            { id: 'orders', label: 'Orders & Customers', icon: ShoppingCart },
            { id: 'coupons', label: 'Coupons', icon: Tag },
            { id: 'returns', label: `Returns (${returns.filter((r) => r.status === 'Requested').length})`, icon: RotateCcw }
          ].map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as AdminTab)}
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

      {/* 1. ANALYTICS TAB */}
      {tab === 'analytics' && analytics && (
        <div className="space-y-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Total Net Revenue', value: formatINR(analytics.kpis.total_revenue), sub: `${analytics.kpis.total_orders} active orders` },
              { label: 'Avg Order Value', value: formatINR(analytics.kpis.avg_order_value), sub: `${analytics.kpis.total_customers} registered customers` },
              { label: 'Low Stock Alerts', value: String(analytics.kpis.low_stock_count), sub: 'Variants at or below threshold', warn: analytics.kpis.low_stock_count > 0 },
              { label: 'Pending Returns', value: String(analytics.kpis.pending_returns_count), sub: `${analytics.kpis.pending_fulfillment} orders awaiting dispatch` }
            ].map((kpi) => (
              <div key={kpi.label} className="p-5 rounded-2xl bg-white border border-[#E6E2D8] space-y-1">
                <p className="text-xs text-[#787368] font-medium">{kpi.label}</p>
                <p className={`text-2xl sm:text-3xl font-semibold tabular-nums ${kpi.warn ? 'text-[#B45309]' : 'text-[#141413]'}`}>
                  {kpi.value}
                </p>
                <p className="text-[11px] text-[#787368]">{kpi.sub}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Revenue Trend Chart */}
            <div className="lg:col-span-7 p-6 rounded-2xl bg-white border border-[#E6E2D8] space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-editorial text-2xl font-semibold">Revenue Over Time</h2>
                <span className="text-xs text-[#787368]">Daily Gross Sales (₹)</span>
              </div>

              <div className="h-56 flex items-end gap-3 pt-6 border-b border-[#ECE8DF] pb-2">
                {analytics.revenueByDay.map((d: any) => {
                  const pct = Math.max(8, Math.round((d.revenue / maxDayRev) * 100));
                  return (
                    <div key={d.date} className="flex-1 flex flex-col items-center gap-2 group h-full justify-end">
                      <span className="text-[10px] font-semibold text-[#141413] tabular-nums opacity-80 group-hover:opacity-100">
                        {formatINR(d.revenue)}
                      </span>
                      <div
                        className="w-full max-w-[44px] rounded-t-lg bg-[#141413] group-hover:bg-[#8E6B47] transition-all"
                        style={{ height: `${pct}%` }}
                        title={`${d.date}: ${formatINR(d.revenue)} (${d.orders} orders)`}
                      />
                      <span className="text-[10px] text-[#787368]">{d.date.slice(5)}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Revenue by Category & Top Products */}
            <div className="lg:col-span-5 p-6 rounded-2xl bg-white border border-[#E6E2D8] space-y-5">
              <h2 className="font-editorial text-2xl font-semibold">Revenue by Category</h2>
              <div className="space-y-3">
                {analytics.revenueByCategory.map((cat: any) => {
                  const pct = analytics.kpis.total_revenue
                    ? Math.min(100, Math.round((cat.revenue / analytics.kpis.total_revenue) * 100))
                    : 0;
                  return (
                    <div key={cat.category} className="space-y-1 text-xs">
                      <div className="flex justify-between">
                        <span className="capitalize font-semibold">{cat.category} ({cat.units} units)</span>
                        <span className="tabular-nums font-medium">{formatINR(cat.revenue)}</span>
                      </div>
                      <div className="h-2 bg-[#EFECE4] rounded-full overflow-hidden">
                        <div className="h-full bg-[#8E6B47]" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="pt-4 border-t border-[#ECE8DF] space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#787368]">Top Selling Pieces</h3>
                {analytics.topProducts.map((tp: any) => (
                  <div key={tp.id} className="flex justify-between text-xs py-1">
                    <span className="truncate pr-2 font-medium">{tp.name}</span>
                    <span className="shrink-0 tabular-nums text-[#59554C]">
                      {tp.units_sold} sold · <strong>{formatINR(tp.revenue)}</strong>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. PRODUCTS TAB */}
      {tab === 'products' && (
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <h2 className="font-editorial text-2xl font-semibold">Catalog Management ({products.length})</h2>
            <button
              type="button"
              onClick={() => setShowProductForm(!showProductForm)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#141413] text-white text-xs font-semibold"
            >
              <Plus size={14} /> {showProductForm ? 'Close Form' : 'Add Product'}
            </button>
          </div>

          {showProductForm && (
            <form onSubmit={handleCreateProduct} className="p-6 rounded-2xl bg-white border border-[#E6E2D8] space-y-4 text-xs">
              <h3 className="text-sm font-semibold">Create New Apparel Piece</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  required
                  placeholder="Product Name"
                  value={newProd.name}
                  onChange={(e) => setNewProd({ ...newProd, name: e.target.value })}
                  className="px-3 py-2 border border-[#DCD7CC] rounded-xl"
                />
                <input
                  required
                  placeholder="Brand"
                  value={newProd.brand}
                  onChange={(e) => setNewProd({ ...newProd, brand: e.target.value })}
                  className="px-3 py-2 border border-[#DCD7CC] rounded-xl"
                />
                <select
                  value={newProd.category}
                  onChange={(e) => setNewProd({ ...newProd, category: e.target.value })}
                  className="px-3 py-2 border border-[#DCD7CC] rounded-xl"
                >
                  <option value="women">Women</option>
                  <option value="men">Men</option>
                  <option value="unisex">Unisex</option>
                </select>
                <input
                  required
                  placeholder="Subcategory (Outerwear, Shirts...)"
                  value={newProd.subcategory}
                  onChange={(e) => setNewProd({ ...newProd, subcategory: e.target.value })}
                  className="px-3 py-2 border border-[#DCD7CC] rounded-xl"
                />
                <input
                  required
                  type="number"
                  placeholder="MRP Base Price (₹)"
                  value={newProd.base_price}
                  onChange={(e) => setNewProd({ ...newProd, base_price: e.target.value })}
                  className="px-3 py-2 border border-[#DCD7CC] rounded-xl"
                />
                <input
                  type="number"
                  placeholder="Sale Discount Price (optional)"
                  value={newProd.discount_price}
                  onChange={(e) => setNewProd({ ...newProd, discount_price: e.target.value })}
                  className="px-3 py-2 border border-[#DCD7CC] rounded-xl"
                />
                <input
                  placeholder="Image URL"
                  value={newProd.imageUrl}
                  onChange={(e) => setNewProd({ ...newProd, imageUrl: e.target.value })}
                  className="px-3 py-2 border border-[#DCD7CC] rounded-xl"
                />
                <input
                  placeholder="Initial Size (M)"
                  value={newProd.size}
                  onChange={(e) => setNewProd({ ...newProd, size: e.target.value })}
                  className="px-3 py-2 border border-[#DCD7CC] rounded-xl"
                />
                <input
                  type="number"
                  placeholder="Initial Stock"
                  value={newProd.stock}
                  onChange={(e) => setNewProd({ ...newProd, stock: e.target.value })}
                  className="px-3 py-2 border border-[#DCD7CC] rounded-xl"
                />
                <textarea
                  required
                  rows={2}
                  placeholder="Product description..."
                  value={newProd.description}
                  onChange={(e) => setNewProd({ ...newProd, description: e.target.value })}
                  className="sm:col-span-3 px-3 py-2 border border-[#DCD7CC] rounded-xl"
                />
              </div>
              <button type="submit" className="px-5 py-2.5 rounded-full bg-[#141413] text-white font-semibold">
                Save Product
              </button>
            </form>
          )}

          {editingProduct && (
            <form onSubmit={handleSaveEditProduct} className="p-6 rounded-2xl bg-[#FFFDF9] border border-[#8E6B47] space-y-4 text-xs">
              <div className="flex justify-between items-center">
                <h3 className="text-sm font-semibold">Edit Pricing &amp; Availability — {editingProduct.name}</h3>
                <button type="button" onClick={() => setEditingProduct(null)} className="text-[#787368]">Cancel</button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <input
                  value={editingProduct.name}
                  onChange={(e) => setEditingProduct({ ...editingProduct, name: e.target.value })}
                  className="px-3 py-2 border border-[#DCD7CC] rounded-xl"
                />
                <input
                  type="number"
                  value={editingProduct.base_price}
                  onChange={(e) => setEditingProduct({ ...editingProduct, base_price: Number(e.target.value) })}
                  className="px-3 py-2 border border-[#DCD7CC] rounded-xl"
                  placeholder="Base Price"
                />
                <input
                  type="number"
                  value={editingProduct.discount_price ?? ''}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      discount_price: e.target.value ? Number(e.target.value) : null
                    })
                  }
                  className="px-3 py-2 border border-[#DCD7CC] rounded-xl"
                  placeholder="Sale Price"
                />
                <label className="flex items-center gap-2 px-3 py-2 border border-[#DCD7CC] rounded-xl bg-white">
                  <input
                    type="checkbox"
                    checked={editingProduct.is_active === 1}
                    onChange={(e) => setEditingProduct({ ...editingProduct, is_active: e.target.checked ? 1 : 0 })}
                  />
                  Active in Storefront
                </label>
              </div>
              <button type="submit" className="px-5 py-2 rounded-full bg-[#141413] text-white font-semibold">
                Update Product
              </button>
            </form>
          )}

          <div className="bg-white rounded-2xl border border-[#E6E2D8] overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F7F5F0] border-b border-[#E6E2D8] text-[#787368] uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4">Product</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">MRP / Sale</th>
                  <th className="py-3 px-4">Stock</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECE8DF]">
                {products.map((p) => (
                  <tr key={p.id}>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <img src={p.images[0]?.url} alt="" className="w-10 h-12 object-cover rounded-md border" />
                        <div>
                          <p className="font-semibold text-[#141413]">{p.name}</p>
                          <p className="text-[11px] text-[#787368]">{p.brand}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 capitalize">{p.category} · {p.subcategory}</td>
                    <td className="py-3 px-4 tabular-nums">
                      <span className="font-semibold">{formatINR(p.discount_price ?? p.base_price)}</span>
                      {p.discount_price && <span className="ml-1.5 text-[#8D877B] line-through">{formatINR(p.base_price)}</span>}
                    </td>
                    <td className="py-3 px-4 tabular-nums font-medium">{p.total_stock} units</td>
                    <td className="py-3 px-4">
                      <span className={`px-2 py-0.5 rounded-full font-semibold ${p.is_active ? 'bg-[#F2F6EE] text-[#2E5E24]' : 'bg-[#FDF2F2] text-[#9B2C2C]'}`}>
                        {p.is_active ? 'Active' : 'Archived'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => setEditingProduct(p)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#DCD7CC] hover:border-[#141413]"
                      >
                        <Edit3 size={12} /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteProduct(p.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#F5C6C6] text-[#9B2C2C] hover:bg-[#FDF2F2]"
                      >
                        <Trash2 size={12} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 3. INVENTORY TAB */}
      {tab === 'inventory' && (
        <div className="space-y-8">
          {/* Low Stock Alerts */}
          {inventory.lowStock.length > 0 && (
            <div className="p-5 rounded-2xl bg-[#FFF9ED] border border-[#F2D9A0] space-y-3">
              <div className="flex items-center gap-2 text-[#B45309] font-semibold text-sm">
                <AlertTriangle size={18} />
                Low-Stock &amp; Out-of-Stock Alerts ({inventory.lowStock.length} variants)
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {inventory.lowStock.map((v) => (
                  <div key={v.id} className="p-3 rounded-xl bg-white border border-[#F2D9A0] flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <p className="font-semibold truncate">{v.product_name}</p>
                      <p className="text-[#6B665D]">
                        {v.size} · {v.color_name} · <strong className={v.stock === 0 ? 'text-[#9B2C2C]' : 'text-[#B45309]'}>{v.stock} left</strong>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRestockVariant(v.id, 10)}
                      className="shrink-0 px-3 py-1.5 rounded-full bg-[#141413] text-white text-[11px] font-semibold"
                    >
                      +10 Restock
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Full Variant Stock Table */}
          <div className="bg-white rounded-2xl border border-[#E6E2D8] overflow-x-auto">
            <div className="px-5 py-4 border-b border-[#E6E2D8]">
              <h3 className="font-editorial text-2xl font-semibold">Variant Stock Ledger (By Size &amp; Color)</h3>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F7F5F0] border-b border-[#E6E2D8] text-[#787368] uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4">SKU</th>
                  <th className="py-3 px-4">Product</th>
                  <th className="py-3 px-4">Size / Color</th>
                  <th className="py-3 px-4">Stock</th>
                  <th className="py-3 px-4 text-right">Quick Adjust</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECE8DF]">
                {inventory.variants.map((v) => (
                  <tr key={v.id}>
                    <td className="py-2.5 px-4 font-mono text-[11px]">{v.sku}</td>
                    <td className="py-2.5 px-4 font-medium">{v.product_name}</td>
                    <td className="py-2.5 px-4">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full border border-black/20" style={{ backgroundColor: v.color_hex }} />
                        <strong>{v.size}</strong> · {v.color_name}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 tabular-nums">
                      <span className={`font-semibold ${v.stock === 0 ? 'text-[#9B2C2C]' : v.stock <= v.low_stock_threshold ? 'text-[#B45309]' : 'text-[#2E5E24]'}`}>
                        {v.stock}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right space-x-1.5">
                      <button
                        type="button"
                        disabled={v.stock <= 0}
                        onClick={() => handleRestockVariant(v.id, -1)}
                        className="px-2 py-1 rounded border border-[#DCD7CC] disabled:opacity-30"
                      >
                        -1
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRestockVariant(v.id, 5)}
                        className="px-2.5 py-1 rounded bg-[#EFECE4] hover:bg-[#141413] hover:text-white font-semibold"
                      >
                        +5
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Inventory Transaction Audit History */}
          <div className="bg-white rounded-2xl border border-[#E6E2D8] overflow-x-auto">
            <div className="px-5 py-4 border-b border-[#E6E2D8]">
              <h3 className="font-editorial text-2xl font-semibold">Inventory Transaction History</h3>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F7F5F0] border-b border-[#E6E2D8] text-[#787368] uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4">Product &amp; Variant</th>
                  <th className="py-3 px-4">Reason</th>
                  <th className="py-3 px-4">Delta</th>
                  <th className="py-3 px-4">Stock Change</th>
                  <th className="py-3 px-4">Reference / Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECE8DF]">
                {inventory.transactions.map((tx) => (
                  <tr key={tx.id}>
                    <td className="py-2.5 px-4 text-[#787368] whitespace-nowrap">
                      {new Date(tx.created_at).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' })}
                    </td>
                    <td className="py-2.5 px-4">
                      <span className="font-medium">{tx.product_name}</span>
                      <span className="block text-[11px] text-[#787368]">{tx.size} · {tx.color_name} ({tx.sku})</span>
                    </td>
                    <td className="py-2.5 px-4">
                      <span className="px-2 py-0.5 rounded bg-[#F3F1EC] font-mono text-[10px]">{tx.reason}</span>
                    </td>
                    <td className={`py-2.5 px-4 font-semibold tabular-nums ${tx.change_qty > 0 ? 'text-[#2E5E24]' : 'text-[#9B2C2C]'}`}>
                      {tx.change_qty > 0 ? `+${tx.change_qty}` : tx.change_qty}
                    </td>
                    <td className="py-2.5 px-4 tabular-nums">{tx.previous_stock} → {tx.new_stock}</td>
                    <td className="py-2.5 px-4 text-[#59554C]">{tx.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. ORDERS & CUSTOMERS TAB */}
      {tab === 'orders' && (
        <div className="space-y-8">
          <div className="bg-white rounded-2xl border border-[#E6E2D8] overflow-x-auto">
            <div className="px-5 py-4 border-b border-[#E6E2D8]">
              <h2 className="font-editorial text-2xl font-semibold">Order Fulfillment ({orders.length})</h2>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F7F5F0] border-b border-[#E6E2D8] text-[#787368] uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4">Order</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Pieces</th>
                  <th className="py-3 px-4">Total</th>
                  <th className="py-3 px-4">Payment</th>
                  <th className="py-3 px-4">Fulfillment Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECE8DF]">
                {orders.map((o) => (
                  <tr key={o.id}>
                    <td className="py-3 px-4">
                      <strong className="block">{o.order_number}</strong>
                      <span className="text-[11px] text-[#787368]">{new Date(o.created_at).toLocaleDateString('en-IN')}</span>
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-medium block">{o.customer_name}</span>
                      <span className="text-[11px] text-[#787368]">{o.customer_email}</span>
                    </td>
                    <td className="py-3 px-4">
                      {o.items.map((i) => `${i.product_name} (${i.size}×${i.quantity})`).join(', ')}
                    </td>
                    <td className="py-3 px-4 font-semibold tabular-nums">{formatINR(o.total_amount)}</td>
                    <td className="py-3 px-4 font-mono text-[11px] text-[#2E5E24]">{o.razorpay_payment_id || 'paid'}</td>
                    <td className="py-3 px-4">
                      <select
                        value={o.status}
                        onChange={(e) => handleOrderStatus(o.id, e.target.value)}
                        className="px-2.5 py-1.5 border border-[#DCD7CC] rounded-lg bg-white text-xs font-medium"
                      >
                        {['Confirmed', 'Packed', 'Shipped', 'Out for Delivery', 'Delivered', 'Cancelled'].map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="bg-white rounded-2xl border border-[#E6E2D8] overflow-x-auto">
            <div className="px-5 py-4 border-b border-[#E6E2D8] flex items-center gap-2">
              <Users size={18} className="text-[#8E6B47]" />
              <h2 className="font-editorial text-2xl font-semibold">Registered Customers ({customers.length})</h2>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F7F5F0] border-b border-[#E6E2D8] text-[#787368] uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Phone</th>
                  <th className="py-3 px-4">Orders</th>
                  <th className="py-3 px-4">Lifetime Spend</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECE8DF]">
                {customers.map((c) => (
                  <tr key={c.id}>
                    <td className="py-3 px-4">
                      <strong className="block">{c.name}</strong>
                      <span className="text-[#787368]">{c.email}</span>
                    </td>
                    <td className="py-3 px-4">{c.phone || '—'}</td>
                    <td className="py-3 px-4 tabular-nums">{c.order_count}</td>
                    <td className="py-3 px-4 font-semibold tabular-nums">{formatINR(c.total_spent)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 5. COUPONS TAB */}
      {tab === 'coupons' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <form onSubmit={handleCreateCoupon} className="lg:col-span-4 p-6 rounded-2xl bg-white border border-[#E6E2D8] space-y-3 text-xs h-fit">
            <h2 className="font-editorial text-2xl font-semibold">Create Coupon</h2>
            <input
              required
              placeholder="Code (e.g. WINTER25)"
              value={newCoupon.code}
              onChange={(e) => setNewCoupon({ ...newCoupon, code: e.target.value.toUpperCase() })}
              className="w-full px-3 py-2.5 border border-[#DCD7CC] rounded-xl uppercase"
            />
            <input
              placeholder="Description"
              value={newCoupon.description}
              onChange={(e) => setNewCoupon({ ...newCoupon, description: e.target.value })}
              className="w-full px-3 py-2.5 border border-[#DCD7CC] rounded-xl"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={newCoupon.discount_type}
                onChange={(e) => setNewCoupon({ ...newCoupon, discount_type: e.target.value as 'percent' | 'flat' })}
                className="px-3 py-2.5 border border-[#DCD7CC] rounded-xl"
              >
                <option value="percent">Percentage (%)</option>
                <option value="flat">Flat Amount (₹)</option>
              </select>
              <input
                required
                type="number"
                placeholder="Value"
                value={newCoupon.discount_value}
                onChange={(e) => setNewCoupon({ ...newCoupon, discount_value: e.target.value })}
                className="px-3 py-2.5 border border-[#DCD7CC] rounded-xl"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                placeholder="Min Order (₹)"
                value={newCoupon.min_order_amount}
                onChange={(e) => setNewCoupon({ ...newCoupon, min_order_amount: e.target.value })}
                className="px-3 py-2.5 border border-[#DCD7CC] rounded-xl"
              />
              <input
                type="number"
                placeholder="Max Discount (₹)"
                value={newCoupon.max_discount_amount}
                onChange={(e) => setNewCoupon({ ...newCoupon, max_discount_amount: e.target.value })}
                className="px-3 py-2.5 border border-[#DCD7CC] rounded-xl"
              />
            </div>
            <button type="submit" className="w-full py-2.5 rounded-full bg-[#141413] text-white font-semibold">
              Publish Coupon
            </button>
          </form>

          <div className="lg:col-span-8 bg-white rounded-2xl border border-[#E6E2D8] overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F7F5F0] border-b border-[#E6E2D8] text-[#787368] uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4">Code</th>
                  <th className="py-3 px-4">Discount</th>
                  <th className="py-3 px-4">Min Spend</th>
                  <th className="py-3 px-4">Used</th>
                  <th className="py-3 px-4 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECE8DF]">
                {coupons.map((c) => (
                  <tr key={c.id}>
                    <td className="py-3 px-4">
                      <strong className="font-mono text-[#141413]">{c.code}</strong>
                      <span className="block text-[11px] text-[#787368]">{c.description}</span>
                    </td>
                    <td className="py-3 px-4 font-semibold">
                      {c.discount_type === 'percent' ? `${c.discount_value}%` : formatINR(c.discount_value)}
                    </td>
                    <td className="py-3 px-4 tabular-nums">{formatINR(c.min_order_amount)}</td>
                    <td className="py-3 px-4 tabular-nums">{c.used_count}</td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleToggleCoupon(c)}
                        className={`px-3 py-1 rounded-full font-semibold ${
                          c.is_active ? 'bg-[#F2F6EE] text-[#2E5E24]' : 'bg-[#EFECE4] text-[#787368]'
                        }`}
                      >
                        {c.is_active ? 'Active' : 'Inactive'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 6. RETURNS & REFUNDS TAB */}
      {tab === 'returns' && (
        <div className="bg-white rounded-2xl border border-[#E6E2D8] overflow-x-auto">
          <div className="px-5 py-4 border-b border-[#E6E2D8]">
            <h2 className="font-editorial text-2xl font-semibold">Returns &amp; Refunds Queue</h2>
          </div>
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F7F5F0] border-b border-[#E6E2D8] text-[#787368] uppercase tracking-wider">
              <tr>
                <th className="py-3 px-4">Return / Order</th>
                <th className="py-3 px-4">Item &amp; Customer</th>
                <th className="py-3 px-4">Reason</th>
                <th className="py-3 px-4">Refund</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ECE8DF]">
              {returns.map((r) => (
                <tr key={r.id}>
                  <td className="py-3 px-4">
                    <strong className="block">{r.return_number}</strong>
                    <span className="text-[11px] text-[#787368]">{r.order_number}</span>
                  </td>
                  <td className="py-3 px-4">
                    <strong className="block">{r.product_name} ({r.size} · ×{r.quantity})</strong>
                    <span className="text-[11px] text-[#787368]">{r.customer_name}</span>
                  </td>
                  <td className="py-3 px-4">
                    <span className="font-medium block">{r.reason}</span>
                    {r.details && <span className="text-[11px] text-[#787368]">{r.details}</span>}
                  </td>
                  <td className="py-3 px-4">
                    <strong className="tabular-nums block">{formatINR(r.refund_amount)}</strong>
                    <span className="text-[11px] text-[#8E6B47] font-medium">
                      {r.status} · {r.refund_status}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right space-x-2">
                    {r.status === 'Requested' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleReturnAction(r.id, { action: 'approve' })}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#2E5E24] text-white font-semibold"
                        >
                          <CheckCircle2 size={13} /> Approve &amp; Restock
                        </button>
                        <button
                          type="button"
                          onClick={() => handleReturnAction(r.id, { action: 'reject' })}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-[#F5C6C6] text-[#9B2C2C] font-semibold"
                        >
                          <XCircle size={13} /> Reject
                        </button>
                      </>
                    ) : r.status === 'Approved' && r.refund_status !== 'Refunded' ? (
                      <button
                        type="button"
                        onClick={() => handleReturnAction(r.id, { refund_status: 'Refunded' })}
                        className="px-3 py-1.5 rounded-full bg-[#141413] text-white font-semibold"
                      >
                        Mark Refunded
                      </button>
                    ) : (
                      <span className="text-[#787368]">{r.refund_status}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
