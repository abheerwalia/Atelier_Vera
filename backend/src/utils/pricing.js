import { db } from '../db/schema.js';

export const FREE_SHIPPING_THRESHOLD = 2999;
export const STANDARD_SHIPPING_FEE = 199;
export const GST_RATE = 0.05; // 5% apparel GST

export function round2(val) {
  return Math.round((Number(val) + Number.EPSILON) * 100) / 100;
}

export function validateCoupon(code, discountedSubtotal) {
  if (!code || !code.trim()) {
    return { valid: false, error: 'Coupon code is required' };
  }
  const normalized = code.trim().toUpperCase();
  const coupon = db.prepare('SELECT * FROM coupons WHERE UPPER(code) = ?').get(normalized);
  if (!coupon) {
    return { valid: false, error: 'Coupon code not found' };
  }
  if (!coupon.is_active) {
    return { valid: false, error: 'This coupon is currently inactive' };
  }
  if (coupon.expires_at && new Date(coupon.expires_at).getTime() < Date.now()) {
    return { valid: false, error: 'This coupon has expired' };
  }
  if (coupon.usage_limit !== null && coupon.used_count >= coupon.usage_limit) {
    return { valid: false, error: 'Coupon usage limit has been reached' };
  }
  if (discountedSubtotal < coupon.min_order_amount) {
    return {
      valid: false,
      error: `Minimum order value of ₹${coupon.min_order_amount.toLocaleString('en-IN')} required for ${coupon.code}`
    };
  }

  let discount = 0;
  if (coupon.discount_type === 'percent') {
    discount = (discountedSubtotal * coupon.discount_value) / 100;
    if (coupon.max_discount_amount !== null) {
      discount = Math.min(discount, coupon.max_discount_amount);
    }
  } else {
    discount = coupon.discount_value;
  }
  discount = round2(Math.min(discount, discountedSubtotal));

  return { valid: true, coupon, discount };
}

export function calculateCartPricing(items, couponCode = null) {
  let mrpSubtotal = 0;
  let saleSubtotal = 0;

  for (const item of items) {
    const unitMrp = Number(item.base_price);
    const unitSale = item.discount_price !== null && item.discount_price !== undefined
      ? Number(item.discount_price)
      : unitMrp;
    mrpSubtotal += unitMrp * item.quantity;
    saleSubtotal += unitSale * item.quantity;
  }

  mrpSubtotal = round2(mrpSubtotal);
  saleSubtotal = round2(saleSubtotal);
  const itemDiscount = round2(mrpSubtotal - saleSubtotal);

  let couponDiscount = 0;
  let appliedCoupon = null;
  let couponError = null;

  if (couponCode && couponCode.trim() && saleSubtotal > 0) {
    const check = validateCoupon(couponCode, saleSubtotal);
    if (check.valid) {
      couponDiscount = check.discount;
      appliedCoupon = {
        code: check.coupon.code,
        description: check.coupon.description,
        discount_type: check.coupon.discount_type,
        discount_value: check.coupon.discount_value
      };
    } else {
      couponError = check.error;
    }
  }

  const netMerchandise = round2(Math.max(0, saleSubtotal - couponDiscount));
  const shippingFee = netMerchandise === 0 || netMerchandise >= FREE_SHIPPING_THRESHOLD ? 0 : STANDARD_SHIPPING_FEE;
  const taxAmount = round2(netMerchandise * GST_RATE);
  const totalAmount = round2(netMerchandise + shippingFee + taxAmount);

  return {
    mrpSubtotal,
    saleSubtotal,
    itemDiscount,
    couponDiscount,
    appliedCoupon,
    couponError,
    shippingFee,
    freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
    amountForFreeShipping: round2(Math.max(0, FREE_SHIPPING_THRESHOLD - netMerchandise)),
    taxAmount,
    totalAmount
  };
}
