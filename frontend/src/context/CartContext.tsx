import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiFetch } from '../lib/api';
import { useAuth } from './AuthContext';
import type { CartItem, CartPricing, Product, ProductVariant } from '../types';

interface GuestCartEntry {
  product: Product;
  variant: ProductVariant;
  quantity: number;
}

const GUEST_CART_KEY = 'atelier_guest_cart';

function computeGuestState(entries: GuestCartEntry[]): { items: CartItem[]; pricing: CartPricing } {
  let mrpSubtotal = 0;
  let saleSubtotal = 0;

  const items: CartItem[] = entries.map((e, idx) => {
    const eff = e.product.discount_price ?? e.product.base_price;
    mrpSubtotal += e.product.base_price * e.quantity;
    saleSubtotal += eff * e.quantity;
    return {
      id: -(idx + 1),
      product_id: e.product.id,
      variant_id: e.variant.id,
      quantity: e.quantity,
      slug: e.product.slug,
      name: e.product.name,
      brand: e.product.brand,
      category: e.product.category,
      base_price: e.product.base_price,
      discount_price: e.product.discount_price,
      effective_price: eff,
      line_total: Math.round(eff * e.quantity * 100) / 100,
      size: e.variant.size,
      color_name: e.variant.color_name,
      color_hex: e.variant.color_hex,
      sku: e.variant.sku,
      stock: e.variant.stock,
      image_url: e.product.images[0]?.url || '',
      unavailable: e.variant.stock <= 0,
      exceeds_stock: e.quantity > e.variant.stock
    };
  });

  const itemDiscount = Math.round((mrpSubtotal - saleSubtotal) * 100) / 100;
  const shippingFee = saleSubtotal === 0 || saleSubtotal >= 2999 ? 0 : 199;
  const taxAmount = Math.round(saleSubtotal * 0.05 * 100) / 100;
  const totalAmount = Math.round((saleSubtotal + shippingFee + taxAmount) * 100) / 100;

  return {
    items,
    pricing: {
      mrpSubtotal,
      saleSubtotal,
      itemDiscount,
      couponDiscount: 0,
      appliedCoupon: null,
      couponError: null,
      shippingFee,
      freeShippingThreshold: 2999,
      amountForFreeShipping: Math.max(0, 2999 - saleSubtotal),
      taxAmount,
      totalAmount
    }
  };
}

interface CartContextValue {
  items: CartItem[];
  pricing: CartPricing;
  couponCode: string | null;
  drawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
  toast: { message: string; type: 'success' | 'error' } | null;
  showToast: (message: string, type?: 'success' | 'error') => void;
  refreshCart: (coupon?: string | null) => Promise<void>;
  addToCart: (product: Product, variant: ProductVariant, quantity?: number) => Promise<void>;
  updateQuantity: (itemId: number, variantId: number, quantity: number) => Promise<void>;
  removeItem: (itemId: number, variantId: number) => Promise<void>;
  applyCoupon: (code: string) => Promise<void>;
  clearCoupon: () => Promise<void>;
  itemCount: number;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [items, setItems] = useState<CartItem[]>([]);
  const [pricing, setPricing] = useState<CartPricing>(computeGuestState([]).pricing);
  const [couponCode, setCouponCode] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const showToast = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3500);
  }, []);

  const refreshCart = useCallback(
    async (overrideCoupon?: string | null) => {
      const activeCoupon = overrideCoupon !== undefined ? overrideCoupon : couponCode;
      if (!user) {
        try {
          const raw = localStorage.getItem(GUEST_CART_KEY);
          const entries: GuestCartEntry[] = raw ? JSON.parse(raw) : [];
          const state = computeGuestState(entries);
          setItems(state.items);
          setPricing(state.pricing);
        } catch {
          setItems([]);
        }
        return;
      }

      try {
        const qs = activeCoupon ? `?coupon=${encodeURIComponent(activeCoupon)}` : '';
        const data = await apiFetch<{ items: CartItem[]; pricing: CartPricing }>(`/cart${qs}`);
        setItems(data.items);
        setPricing(data.pricing);
        if (activeCoupon && data.pricing.couponError) {
          setCouponCode(null);
        }
      } catch {
        // ignore transient errors
      }
    },
    [user, couponCode]
  );

  // Merge guest cart into backend cart upon login
  useEffect(() => {
    async function syncGuestCartOnLogin() {
      if (!user) {
        refreshCart();
        return;
      }
      const raw = localStorage.getItem(GUEST_CART_KEY);
      if (raw) {
        try {
          const entries: GuestCartEntry[] = JSON.parse(raw);
          for (const entry of entries) {
            await apiFetch('/cart/items', {
              method: 'POST',
              body: JSON.stringify({
                productId: entry.product.id,
                variantId: entry.variant.id,
                quantity: entry.quantity
              })
            }).catch(() => {});
          }
          localStorage.removeItem(GUEST_CART_KEY);
        } catch {
          localStorage.removeItem(GUEST_CART_KEY);
        }
      }
      refreshCart();
    }
    syncGuestCartOnLogin();
  }, [user, refreshCart]);

  const addToCart = async (product: Product, variant: ProductVariant, quantity = 1) => {
    if (variant.stock <= 0) {
      showToast('This size and color combination is currently out of stock.', 'error');
      return;
    }

    if (!user) {
      const raw = localStorage.getItem(GUEST_CART_KEY);
      const entries: GuestCartEntry[] = raw ? JSON.parse(raw) : [];
      const existing = entries.find((e) => e.variant.id === variant.id);
      const nextQty = (existing ? existing.quantity : 0) + quantity;
      if (nextQty > variant.stock) {
        showToast(`Only ${variant.stock} unit(s) available in stock.`, 'error');
        return;
      }
      if (existing) {
        existing.quantity = nextQty;
      } else {
        entries.push({ product, variant, quantity });
      }
      localStorage.setItem(GUEST_CART_KEY, JSON.stringify(entries));
      await refreshCart();
      setDrawerOpen(true);
      showToast(`Added ${product.name} (${variant.size}) to bag`);
      return;
    }

    const qs = couponCode ? `?coupon=${encodeURIComponent(couponCode)}` : '';
    const data = await apiFetch<{ items: CartItem[]; pricing: CartPricing }>(`/cart/items${qs}`, {
      method: 'POST',
      body: JSON.stringify({ productId: product.id, variantId: variant.id, quantity })
    });
    setItems(data.items);
    setPricing(data.pricing);
    setDrawerOpen(true);
    showToast(`Added ${product.name} (${variant.size}) to bag`);
  };

  const updateQuantity = async (itemId: number, variantId: number, quantity: number) => {
    if (!user) {
      const raw = localStorage.getItem(GUEST_CART_KEY);
      let entries: GuestCartEntry[] = raw ? JSON.parse(raw) : [];
      if (quantity <= 0) {
        entries = entries.filter((e) => e.variant.id !== variantId);
      } else {
        const entry = entries.find((e) => e.variant.id === variantId);
        if (entry) {
          if (quantity > entry.variant.stock) {
            showToast(`Only ${entry.variant.stock} available`, 'error');
            return;
          }
          entry.quantity = quantity;
        }
      }
      localStorage.setItem(GUEST_CART_KEY, JSON.stringify(entries));
      await refreshCart();
      return;
    }

    const qs = couponCode ? `?coupon=${encodeURIComponent(couponCode)}` : '';
    const data = await apiFetch<{ items: CartItem[]; pricing: CartPricing }>(`/cart/items/${itemId}${qs}`, {
      method: 'PATCH',
      body: JSON.stringify({ quantity })
    });
    setItems(data.items);
    setPricing(data.pricing);
  };

  const removeItem = async (itemId: number, variantId: number) => {
    if (!user) {
      const raw = localStorage.getItem(GUEST_CART_KEY);
      const entries: GuestCartEntry[] = raw ? JSON.parse(raw) : [];
      localStorage.setItem(GUEST_CART_KEY, JSON.stringify(entries.filter((e) => e.variant.id !== variantId)));
      await refreshCart();
      return;
    }

    const qs = couponCode ? `?coupon=${encodeURIComponent(couponCode)}` : '';
    const data = await apiFetch<{ items: CartItem[]; pricing: CartPricing }>(`/cart/items/${itemId}${qs}`, {
      method: 'DELETE'
    });
    setItems(data.items);
    setPricing(data.pricing);
  };

  const applyCoupon = async (code: string) => {
    if (!user) {
      showToast('Sign in to apply promotional coupons at checkout.', 'error');
      return;
    }
    const data = await apiFetch<{ items: CartItem[]; pricing: CartPricing }>('/cart/validate-coupon', {
      method: 'POST',
      body: JSON.stringify({ code })
    });
    setItems(data.items);
    setPricing(data.pricing);
    setCouponCode(data.pricing.appliedCoupon?.code || code.toUpperCase());
    showToast(`Coupon ${code.toUpperCase()} applied!`);
  };

  const clearCoupon = async () => {
    setCouponCode(null);
    await refreshCart(null);
  };

  const itemCount = items.reduce((sum, i) => sum + i.quantity, 0);

  return (
    <CartContext.Provider
      value={{
        items,
        pricing,
        couponCode,
        drawerOpen,
        setDrawerOpen,
        toast,
        showToast,
        refreshCart,
        addToCart,
        updateQuantity,
        removeItem,
        applyCoupon,
        clearCoupon,
        itemCount
      }}
    >
      {children}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-5 py-3 rounded-lg shadow-xl text-sm font-medium transition-all ${
            toast.type === 'error'
              ? 'bg-[#8F2D2D] text-white'
              : 'bg-[#141413] text-[#FAF9F6] border border-[#3B3A37]'
          }`}
        >
          {toast.message}
        </div>
      )}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
