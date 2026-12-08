import express from 'express';
import crypto from 'node:crypto';
import Razorpay from 'razorpay';
import { db, transaction } from '../db/schema.js';
import { requireAuth } from '../middleware/auth.js';
import { getCartState } from './cart.js';
import { adjustVariantStock } from '../utils/inventory.js';

const router = express.Router();

function getRazorpayCredentials() {
  const keyId = process.env.RAZORPAY_KEY_ID || 'rzp_test_atelier_demo_key';
  const keySecret = process.env.RAZORPAY_KEY_SECRET || 'atelier_vera_razorpay_test_secret_key';
  const demoMode = process.env.RAZORPAY_DEMO_MODE !== 'false' || keyId === 'rzp_test_atelier_demo_key';
  return { keyId, keySecret, demoMode };
}

router.get('/config', requireAuth, (_req, res) => {
  const { keyId, demoMode } = getRazorpayCredentials();
  res.json({ keyId, demoMode, currency: 'INR' });
});

router.post('/create-order', requireAuth, async (req, res) => {
  const { addressId, shippingAddress, couponCode = null } = req.body || {};
  const { items, pricing } = getCartState(req.user.id, couponCode);

  if (!items.length) {
    return res.status(400).json({ error: 'Cannot checkout with an empty cart' });
  }

  for (const item of items) {
    if (!item.is_active || item.stock <= 0) {
      return res.status(409).json({
        error: `${item.name} (${item.size} / ${item.color_name}) is currently out of stock. Please remove it from your cart.`
      });
    }
    if (item.quantity > item.stock) {
      return res.status(409).json({
        error: `Only ${item.stock} unit(s) available for ${item.name} (${item.size} / ${item.color_name}).`
      });
    }
  }

  if (couponCode && pricing.couponError) {
    return res.status(400).json({ error: pricing.couponError });
  }

  let resolvedAddress = null;
  if (addressId) {
    resolvedAddress = db
      .prepare('SELECT * FROM addresses WHERE id = ? AND user_id = ?')
      .get(Number(addressId), req.user.id);
    if (!resolvedAddress) {
      return res.status(404).json({ error: 'Selected shipping address not found' });
    }
  } else if (shippingAddress && shippingAddress.line1 && shippingAddress.city && shippingAddress.postal_code) {
    resolvedAddress = shippingAddress;
  } else {
    return res.status(400).json({ error: 'Please select or enter a shipping address' });
  }

  const amountPaise = Math.round(pricing.totalAmount * 100);
  const { keyId, keySecret, demoMode } = getRazorpayCredentials();

  let razorpayOrderId;
  if (!demoMode) {
    try {
      const rzp = new Razorpay({ key_id: keyId, key_secret: keySecret });
      const rzpOrder = await rzp.orders.create({
        amount: amountPaise,
        currency: 'INR',
        receipt: `rcpt_${req.user.id}_${Date.now()}`
      });
      razorpayOrderId = rzpOrder.id;
    } catch (err) {
      return res.status(502).json({ error: `Razorpay order creation failed: ${err.message}` });
    }
  } else {
    razorpayOrderId = `order_${crypto.randomBytes(7).toString('hex')}`;
  }

  const checkoutPayload = {
    items: items.map((i) => ({
      product_id: i.product_id,
      variant_id: i.variant_id,
      product_name: i.name,
      brand: i.brand,
      image_url: i.image_url || '',
      size: i.size,
      color_name: i.color_name,
      color_hex: i.color_hex,
      sku: i.sku,
      unit_price: i.effective_price,
      quantity: i.quantity,
      line_total: i.line_total
    })),
    pricing,
    shippingAddress: resolvedAddress
  };

  db.prepare(`
    INSERT INTO payment_intents (user_id, razorpay_order_id, amount_paise, currency, checkout_payload_json, status)
    VALUES (?, ?, ?, 'INR', ?, 'created')
  `).run(req.user.id, razorpayOrderId, amountPaise, JSON.stringify(checkoutPayload));

  // For interactive test-mode demo checkout simulation in the UI,
  // generate an HMAC helper signature ONLY via dedicated test-simulate endpoint if requested, never pre-verified here.
  res.status(201).json({
    razorpayOrderId,
    amountPaise,
    currency: 'INR',
    keyId,
    demoMode,
    pricing
  });
});

// Test-mode gateway helper: issues a valid Razorpay test payment_id & signature when RAZORPAY_DEMO_MODE is enabled
// (mirrors what Razorpay's hosted checkout returns to the browser on a successful test card/UPI authorization)
router.post('/demo-authorize', requireAuth, (req, res) => {
  const { keySecret, demoMode } = getRazorpayCredentials();
  if (!demoMode) {
    return res.status(403).json({ error: 'Demo authorization is disabled when using live/external Razorpay checkout' });
  }

  const { razorpay_order_id } = req.body || {};
  const intent = db
    .prepare('SELECT * FROM payment_intents WHERE razorpay_order_id = ? AND user_id = ?')
    .get(razorpay_order_id, req.user.id);

  if (!intent) {
    return res.status(404).json({ error: 'Payment session not found' });
  }

  const razorpay_payment_id = `pay_${crypto.randomBytes(7).toString('hex')}`;
  const razorpay_signature = crypto
    .createHmac('sha256', keySecret)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest('hex');

  res.json({
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_signature
  });
});

router.post('/verify', requireAuth, (req, res) => {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};

  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return res.status(400).json({ error: 'Missing Razorpay payment verification parameters' });
  }

  const { keySecret } = getRazorpayCredentials();
  const expectedSignature = crypto
    .createHmac('sha256', keySecret)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest('hex');

  const sigBuffer = Buffer.from(String(razorpay_signature), 'utf8');
  const expectedBuffer = Buffer.from(expectedSignature, 'utf8');
  const signatureValid =
    sigBuffer.length === expectedBuffer.length && crypto.timingSafeEqual(sigBuffer, expectedBuffer);

  const intent = db
    .prepare('SELECT * FROM payment_intents WHERE razorpay_order_id = ? AND user_id = ?')
    .get(razorpay_order_id, req.user.id);

  if (!intent) {
    return res.status(404).json({ error: 'Payment intent not found' });
  }

  if (!signatureValid) {
    db.prepare(`
      INSERT INTO payments (payment_intent_id, user_id, razorpay_order_id, razorpay_payment_id, razorpay_signature, amount_paise, status, failure_reason, verified)
      VALUES (?, ?, ?, ?, ?, ?, 'failed', 'Invalid Razorpay HMAC signature', 0)
    `).run(intent.id, req.user.id, razorpay_order_id, razorpay_payment_id, razorpay_signature, intent.amount_paise);

    db.prepare(`UPDATE payment_intents SET status = 'failed' WHERE id = ?`).run(intent.id);
    return res.status(400).json({ error: 'Payment signature verification failed. Order was not created.' });
  }

  if (intent.status === 'paid') {
    const existingOrder = db.prepare('SELECT * FROM orders WHERE razorpay_order_id = ?').get(razorpay_order_id);
    if (existingOrder) {
      return res.json({ order: existingOrder, alreadyProcessed: true });
    }
  }

  const payload = JSON.parse(intent.checkout_payload_json);

  try {
    const createdOrder = transaction(() => {
      const orderNumber = `AV-${new Date().getFullYear()}-${String(Math.floor(100000 + Math.random() * 900000))}`;
      const trackingNumber = `TRK${Date.now().toString().slice(-8)}`;
      const { pricing, items, shippingAddress } = payload;

      // 1. Insert order ONLY after verified payment
      const orderRes = db
        .prepare(`
          INSERT INTO orders (
            order_number, user_id, status, subtotal, item_discount,
            coupon_code, coupon_discount, shipping_fee, tax_amount, total_amount,
            shipping_address_json, payment_status, razorpay_order_id, razorpay_payment_id, tracking_number
          )
          VALUES (?, ?, 'Confirmed', ?, ?, ?, ?, ?, ?, ?, ?, 'paid', ?, ?, ?)
        `)
        .run(
          orderNumber,
          req.user.id,
          pricing.saleSubtotal,
          pricing.itemDiscount,
          pricing.appliedCoupon?.code || null,
          pricing.couponDiscount || 0,
          pricing.shippingFee,
          pricing.taxAmount,
          pricing.totalAmount,
          JSON.stringify(shippingAddress),
          razorpay_order_id,
          razorpay_payment_id,
          trackingNumber
        );

      const orderId = Number(orderRes.lastInsertRowid);

      // 2. Insert order items & atomically decrement stock + record inventory transaction
      for (const item of items) {
        db.prepare(`
          INSERT INTO order_items (
            order_id, product_id, variant_id, product_name, brand, image_url,
            size, color_name, color_hex, sku, unit_price, quantity, line_total
          )
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          orderId,
          item.product_id,
          item.variant_id,
          item.product_name,
          item.brand,
          item.image_url,
          item.size,
          item.color_name,
          item.color_hex,
          item.sku,
          item.unit_price,
          item.quantity,
          item.line_total
        );

        adjustVariantStock({
          variantId: item.variant_id,
          changeQty: -item.quantity,
          reason: 'ORDER_PLACED',
          referenceType: 'order',
          referenceId: orderNumber,
          note: `Order ${orderNumber} placed (Payment ${razorpay_payment_id})`,
          userId: req.user.id
        });

        db.prepare('UPDATE products SET popularity_score = popularity_score + ? WHERE id = ?').run(
          item.quantity * 5,
          item.product_id
        );
      }

      // 3. Increment coupon usage if applied
      if (pricing.appliedCoupon?.code) {
        db.prepare('UPDATE coupons SET used_count = used_count + 1 WHERE UPPER(code) = ?').run(
          pricing.appliedCoupon.code.toUpperCase()
        );
      }

      // 4. Record verified payment & update intent
      db.prepare(`
        INSERT INTO payments (
          payment_intent_id, user_id, order_id, razorpay_order_id,
          razorpay_payment_id, razorpay_signature, amount_paise, status, verified
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, 'captured', 1)
      `).run(
        intent.id,
        req.user.id,
        orderId,
        razorpay_order_id,
        razorpay_payment_id,
        razorpay_signature,
        intent.amount_paise
      );

      db.prepare(`UPDATE payment_intents SET status = 'paid' WHERE id = ?`).run(intent.id);

      // 5. Clear user's cart
      db.prepare('DELETE FROM cart_items WHERE user_id = ?').run(req.user.id);

      const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
      const orderItems = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(orderId);
      return {
        ...order,
        shipping_address: JSON.parse(order.shipping_address_json),
        items: orderItems
      };
    });

    res.status(201).json({ verified: true, order: createdOrder });
  } catch (err) {
    res.status(err.status || 409).json({
      error: err.message || 'Order creation failed after payment due to stock unavailability'
    });
  }
});

router.post('/failure', requireAuth, (req, res) => {
  const { razorpay_order_id, razorpay_payment_id = null, reason = 'Payment declined or cancelled by user' } = req.body || {};

  const intent = db
    .prepare('SELECT * FROM payment_intents WHERE razorpay_order_id = ? AND user_id = ?')
    .get(razorpay_order_id, req.user.id);

  if (intent && intent.status !== 'paid') {
    db.prepare(`UPDATE payment_intents SET status = 'failed' WHERE id = ?`).run(intent.id);
    db.prepare(`
      INSERT INTO payments (payment_intent_id, user_id, razorpay_order_id, razorpay_payment_id, amount_paise, status, failure_reason, verified)
      VALUES (?, ?, ?, ?, ?, 'failed', ?, 0)
    `).run(intent.id, req.user.id, razorpay_order_id, razorpay_payment_id, intent.amount_paise, reason);
  }

  res.json({ recorded: true, message: reason });
});

export default router;
