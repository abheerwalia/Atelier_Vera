import express from 'express';
import { db, transaction } from '../db/schema.js';
import { requireAuth } from '../middleware/auth.js';
import { adjustVariantStock } from '../utils/inventory.js';
import { round2 } from '../utils/pricing.js';

const router = express.Router();

function attachOrderDetails(orders) {
  if (!orders.length) return [];
  const ids = orders.map((o) => o.id);
  const placeholders = ids.map(() => '?').join(',');

  const items = db.prepare(`SELECT * FROM order_items WHERE order_id IN (${placeholders})`).all(...ids);
  const returns = db
    .prepare(`SELECT * FROM returns WHERE order_id IN (${placeholders}) ORDER BY created_at DESC`)
    .all(...ids);

  const itemMap = new Map();
  for (const i of items) {
    if (!itemMap.has(i.order_id)) itemMap.set(i.order_id, []);
    itemMap.get(i.order_id).push(i);
  }

  const returnMap = new Map();
  for (const r of returns) {
    if (!returnMap.has(r.order_id)) returnMap.set(r.order_id, []);
    returnMap.get(r.order_id).push(r);
  }

  return orders.map((o) => ({
    ...o,
    shipping_address: JSON.parse(o.shipping_address_json),
    items: itemMap.get(o.id) || [],
    returns: returnMap.get(o.id) || []
  }));
}

router.get('/', requireAuth, (req, res) => {
  const rows = db.prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC, id DESC').all(req.user.id);
  res.json({ orders: attachOrderDetails(rows) });
});

router.get('/:id', requireAuth, (req, res) => {
  const orderId = Number(req.params.id);
  const row = db.prepare('SELECT * FROM orders WHERE id = ? AND user_id = ?').get(orderId, req.user.id);
  if (!row) {
    return res.status(404).json({ error: 'Order not found' });
  }
  const [order] = attachOrderDetails([row]);
  res.json({ order });
});

router.post('/:id/cancel', requireAuth, (req, res) => {
  const orderId = Number(req.params.id);
  const { reason = 'Cancelled by customer' } = req.body || {};

  const order = db.prepare('SELECT * FROM orders WHERE id = ? AND user_id = ?').get(orderId, req.user.id);
  if (!order) {
    return res.status(404).json({ error: 'Order not found' });
  }

  if (!['Confirmed', 'Packed'].includes(order.status)) {
    return res.status(400).json({
      error: `Order cannot be cancelled once it is ${order.status}`
    });
  }

  const updated = transaction(() => {
    const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(orderId);
    for (const item of items) {
      adjustVariantStock({
        variantId: item.variant_id,
        changeQty: item.quantity,
        reason: 'ORDER_CANCELLED',
        referenceType: 'order',
        referenceId: order.order_number,
        note: `Stock restored on order cancellation (${reason})`,
        userId: req.user.id
      });
    }

    db.prepare(`
      UPDATE orders
      SET status = 'Cancelled', cancelled_reason = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(reason.trim(), orderId);

    const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
    return attachOrderDetails([row])[0];
  });

  res.json({ order: updated });
});

router.post('/:id/returns', requireAuth, (req, res) => {
  const orderId = Number(req.params.id);
  const { orderItemId, quantity = 1, reason, details = '' } = req.body || {};

  if (!orderItemId || !reason?.trim() || Number(quantity) < 1) {
    return res.status(400).json({ error: 'Order item, valid quantity, and return reason are required' });
  }

  const order = db.prepare('SELECT * FROM orders WHERE id = ? AND user_id = ?').get(orderId, req.user.id);
  if (!order) {
    return res.status(404).json({ error: 'Order not found' });
  }

  if (order.status !== 'Delivered') {
    return res.status(400).json({ error: 'Returns can only be requested for delivered orders' });
  }

  const orderItem = db
    .prepare('SELECT * FROM order_items WHERE id = ? AND order_id = ?')
    .get(Number(orderItemId), orderId);

  if (!orderItem) {
    return res.status(404).json({ error: 'Order item not found' });
  }

  const alreadyReturned = db
    .prepare(`
      SELECT COALESCE(SUM(quantity), 0) AS qty
      FROM returns
      WHERE order_item_id = ? AND status != 'Rejected'
    `)
    .get(orderItem.id).qty;

  const qty = Number(quantity);
  if (alreadyReturned + qty > orderItem.quantity) {
    return res.status(400).json({
      error: `Cannot return ${qty} unit(s). Remaining returnable quantity: ${orderItem.quantity - alreadyReturned}`
    });
  }

  const returnNumber = `RET-${new Date().getFullYear()}-${String(Math.floor(10000 + Math.random() * 90000))}`;
  const refundAmount = round2(orderItem.unit_price * qty);

  const result = db
    .prepare(`
      INSERT INTO returns (return_number, order_id, order_item_id, user_id, quantity, reason, details, status, refund_status, refund_amount)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'Requested', 'Pending', ?)
    `)
    .run(returnNumber, orderId, orderItem.id, req.user.id, qty, reason.trim(), details.trim(), refundAmount);

  const returnReq = db.prepare('SELECT * FROM returns WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json({ returnRequest: returnReq });
});

export default router;
