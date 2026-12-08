export interface User {
  id: number;
  name: string;
  email: string;
  phone: string;
  role: 'customer' | 'admin';
  created_at?: string;
}

export interface Address {
  id: number;
  user_id?: number;
  label: string;
  full_name: string;
  phone: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  postal_code: string;
  country: string;
  is_default: number;
}

export interface ProductImage {
  id: number;
  product_id: number;
  url: string;
  alt: string;
  sort_order: number;
}

export interface ProductVariant {
  id: number;
  product_id: number;
  size: string;
  color_name: string;
  color_hex: string;
  sku: string;
  stock: number;
  low_stock_threshold: number;
}

export interface Review {
  id: number;
  product_id: number;
  user_id: number;
  user_name: string;
  rating: number;
  title: string;
  comment: string;
  is_verified_purchase: number;
  created_at: string;
}

export interface Product {
  id: number;
  slug: string;
  name: string;
  brand: string;
  category: 'men' | 'women' | 'unisex';
  subcategory: string;
  description: string;
  fabric_care: string;
  base_price: number;
  discount_price: number | null;
  effective_price: number;
  discount_percent: number;
  is_new_arrival: number;
  is_trending: number;
  is_active: number;
  popularity_score: number;
  total_stock: number;
  in_stock: boolean;
  avg_rating: number;
  review_count: number;
  is_wishlisted: boolean;
  images: ProductImage[];
  variants: ProductVariant[];
  reviews?: Review[];
  rating_breakdown?: Record<number, number>;
}

export interface CartItem {
  id: number;
  product_id: number;
  variant_id: number;
  quantity: number;
  slug: string;
  name: string;
  brand: string;
  category: string;
  base_price: number;
  discount_price: number | null;
  effective_price: number;
  line_total: number;
  size: string;
  color_name: string;
  color_hex: string;
  sku: string;
  stock: number;
  image_url: string;
  unavailable: boolean;
  exceeds_stock: boolean;
}

export interface CartPricing {
  mrpSubtotal: number;
  saleSubtotal: number;
  itemDiscount: number;
  couponDiscount: number;
  appliedCoupon: {
    code: string;
    description: string;
    discount_type: 'percent' | 'flat';
    discount_value: number;
  } | null;
  couponError: string | null;
  shippingFee: number;
  freeShippingThreshold: number;
  amountForFreeShipping: number;
  taxAmount: number;
  totalAmount: number;
}

export interface OrderItem {
  id: number;
  order_id: number;
  product_id: number;
  variant_id: number;
  product_name: string;
  brand: string;
  image_url: string;
  size: string;
  color_name: string;
  color_hex: string;
  sku: string;
  unit_price: number;
  quantity: number;
  line_total: number;
}

export interface ReturnRequest {
  id: number;
  return_number: string;
  order_id: number;
  order_item_id: number;
  user_id: number;
  quantity: number;
  reason: string;
  details: string;
  status: 'Requested' | 'Approved' | 'Rejected';
  refund_status: 'Pending' | 'Initiated' | 'Refunded' | 'Not Applicable';
  refund_amount: number;
  admin_note: string;
  created_at: string;
  updated_at: string;
  order_number?: string;
  customer_name?: string;
  customer_email?: string;
  product_name?: string;
  size?: string;
  color_name?: string;
  sku?: string;
  image_url?: string;
}

export interface Order {
  id: number;
  order_number: string;
  user_id: number;
  customer_name?: string;
  customer_email?: string;
  status: 'Confirmed' | 'Packed' | 'Shipped' | 'Out for Delivery' | 'Delivered' | 'Cancelled';
  subtotal: number;
  item_discount: number;
  coupon_code: string | null;
  coupon_discount: number;
  shipping_fee: number;
  tax_amount: number;
  total_amount: number;
  shipping_address: Address;
  payment_status: string;
  razorpay_order_id: string | null;
  razorpay_payment_id: string | null;
  tracking_number: string | null;
  cancelled_reason: string | null;
  created_at: string;
  updated_at: string;
  items: OrderItem[];
  returns?: ReturnRequest[];
}

export interface Coupon {
  id: number;
  code: string;
  description: string;
  discount_type: 'percent' | 'flat';
  discount_value: number;
  min_order_amount: number;
  max_discount_amount: number | null;
  usage_limit: number | null;
  used_count: number;
  expires_at: string | null;
  is_active: number;
}
