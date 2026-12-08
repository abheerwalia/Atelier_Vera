import express from 'express';
import { db } from '../db/schema.js';
import { requireAuth } from '../middleware/auth.js';
import { calculateCartPricing, validateCoupon } from '../utils/pricing.js';

const router = express.Router();

export function getCartState(userId, couponCode = null) {
  const items = db
    .prepare(`
      SELECT
        ci.id,
        ci.product_id,
        ci.variant_id,
        ci.quantity,
        p.slug,
        p.name,
        p.brand,
        p.category,
        p.base_price,
        p.discount_price,
        p.is_active,
        pv.size,
        pv.color_name,
        pv.color_hex,
        pv.sku,
        pv.stock,
        (SELECT url FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.sort_order ASC, pi.id ASC LIMIT 1) AS image_url
      FROM cart_items ci
      JOIN products p ON p.id = ci.product_id
      JOIN product_variants pv ON pv.id = ci.variant_id
      WHERE ci.user_id = ?
      ORDER BY ci.created_at DESC, ci.id DESC
    `)
    .all(userId)
    .map((item) => {
      const effectivePrice =
        item.discount_price !== null && item.discount_price !== undefined ? item.discount_price : item.base_price;
      return {
        ...item,
        effective_price: effectivePrice,
        line_total: Math.round((effectivePrice * item.quantity + Number.EPSILON) * 100) / 100,
        unavailable: !item.is_active || item.stock === 0,
        exceeds_stock: item.quantity > item.stock
      };
    });

  const pricing = calculateCartPricing(items, couponCode);
  return { items, pricing };
}

router.get('/', requireAuth, (req, res) => {
  const couponCode = req.query.coupon || null;
  res.json(getCartState(req.user.id, couponCode));
});

router.post('/items', requireAuth, (req, res) => {
  const { productId, variantId, quantity = 1 } = req.body || {};
  const qty = Number(quantity);

  if (!productId || !variantId || !Number.isInteger(qty) || qty < 1) {
    return res.status(400).json({ error: 'Valid productId, variantId, and positive quantity are required' });
  }

  const variant = db
    .prepare(`
      SELECT pv.*, p.is_active, p.name
      FROM product_variants pv
      JOIN products p ON p.id = pv.product_id
      WHERE pv.id = ? AND pv.product_id = ?
    `)
    .get(Number(variantId), Number(productId));

  if (!variant || !variant.is_active) {
    return res.status(404).json({ error: 'Product or variant is unavailable' });
  }

  if (variant.stock <= 0) {
    return res.status(409).json({ error: `${variant.name} (${variant.size} / ${variant.color_name}) is out of stock` });
  }

  const existing = db
    .prepare('SELECT id, quantity FROM cart_items WHERE user_id = ? AND variant_id = ?')
    .get(req.user.id, variant.id);

  const newQty = (existing ? existing.quantity : 0) + qty;
  if (newQty > variant.stock) {
    return res.status(409).json({
      error: `Only ${variant.stock} unit(s) available for ${variant.name} (${variant.size} / ${variant.color_name})`
    });
  }

  if (existing) {
    db.prepare('UPDATE cart_items SET quantity = ? WHERE id = ?').run(newQty, existing.id);
  } else {
    db.prepare('INSERT INTO cart_items (user_id, product_id, variant_id, quantity) VALUES (?, ?, ?, ?)').run(
      req.user.id,
      Number(productId),
      variant.id,
      qty
    );
  }

  res.status(201).json(getCartState(req.user.id));
});

router.patch('/items/:id', requireAuth, (req, res) => {
  const itemId = Number(req.params.id);
  const qty = Number(req.body?.quantity);
  if (!Number.isInteger(qty) || qty < 0) {
    return res.status(400).json({ error: 'Quantity must be a non-negative integer' });
  }

  const existing = db
    .prepare(`
      SELECT ci.*, pv.stock, pv.size, pv.color_name, p.name
      FROM cart_items ci
      JOIN product_variants pv ON pv.id = ci.variant_id
      JOIN products p ON p.id = ci.product_id
      WHERE ci.id = ? AND ci.user_id = ?
    `)
    .get(itemId, req.user.id);

  if (!existing) {
    return res.status(404).json({ error: 'Cart item not found' });
  }

  if (qty === 0) {
    db.prepare('DELETE FROM cart_items WHERE id = ?').run(itemId);
    return res.json(getCartState(req.user.id, req.query.coupon || null));
  }

  if (qty > existing.stock) {
    return res.status(409).json({
      error: `Only ${existing.stock} unit(s) available for ${existing.name} (${existing.size} / ${existing.color_name})`
    });
  }

  db.prepare('UPDATE cart_items SET quantity = ? WHERE id = ?').run(qty, itemId);
  res.json(getCartState(req.user.id, req.query.coupon || null));
});

router.delete('/items/:id', requireAuth, (req, res) => {
  const itemId = Number(req.params.id);
  db.prepare('DELETE FROM cart_items WHERE id = ? AND user_id = ?').run(itemId, req.user.id);
  res.json(getCartState(req.user.id, req.query.coupon || null));
});

router.post('/validate-coupon', requireAuth, (req, res) => {
  const { code } = req.body || {};
  const state = getCartState(req.user.id);
  if (!state.items.length) {
    return res.status(400).json({ error: 'Your cart is empty' });
  }

  const check = validateCoupon(code, state.pricing.saleSubtotal);
  if (!check.valid) {
    return res.status(400).json({ error: check.error });
  }

  res.json(getCartState(req.user.id, check.coupon.code));
});

export default router;
