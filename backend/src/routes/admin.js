import express from 'express';
import { db, transaction } from '../db/schema.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { adjustVariantStock } from '../utils/inventory.js';

const router = express.Router();

router.use(requireAuth, requireAdmin);

// 1. Sales Analytics & Revenue Charts
router.get('/analytics', (_req, res) => {
  const kpis = db
    .prepare(`
      SELECT
        COALESCE(SUM(CASE WHEN status != 'Cancelled' THEN total_amount ELSE 0 END), 0) AS total_revenue,
        COUNT(CASE WHEN status != 'Cancelled' THEN 1 END) AS total_orders,
        COALESCE(AVG(CASE WHEN status != 'Cancelled' THEN total_amount END), 0) AS avg_order_value,
        COUNT(CASE WHEN status = 'Confirmed' OR status = 'Packed' THEN 1 END) AS pending_fulfillment
      FROM orders
    `)
    .get();

  const lowStockCount = db
    .prepare('SELECT COUNT(*) AS cnt FROM product_variants WHERE stock <= low_stock_threshold')
    .get().cnt;

  const pendingReturnsCount = db
    .prepare(`SELECT COUNT(*) AS cnt FROM returns WHERE status = 'Requested'`)
    .get().cnt;

  const totalCustomers = db.prepare(`SELECT COUNT(*) AS cnt FROM users WHERE role = 'customer'`).get().cnt;

  const revenueByDay = db
    .prepare(`
      SELECT
        substr(created_at, 1, 10) AS date,
        ROUND(SUM(total_amount), 2) AS revenue,
        COUNT(*) AS orders
      FROM orders
      WHERE status != 'Cancelled'
      GROUP BY substr(created_at, 1, 10)
      ORDER BY date ASC
      LIMIT 14
    `)
    .all();

  const revenueByCategory = db
    .prepare(`
      SELECT
        p.category,
        ROUND(SUM(oi.line_total), 2) AS revenue,
        SUM(oi.quantity) AS units
      FROM order_items oi
      JOIN orders o ON o.id = oi.order_id
      JOIN products p ON p.id = oi.product_id
      WHERE o.status != 'Cancelled'
      GROUP BY p.category
      ORDER BY revenue DESC
    `)
    .all();

  const statusBreakdown = db
    .prepare(`
      SELECT status, COUNT(*) AS count
      FROM orders
      GROUP BY status
    `)
    .all();

  const topProducts = db
    .prepare(`
      SELECT
        p.id,
        p.name,
        p.brand,
        p.category,
        SUM(oi.quantity) AS units_sold,
        ROUND(SUM(oi.line_total), 2) AS revenue
      FROM order_items oi
      JOIN orders o ON o.id = oi.order_id
      JOIN products p ON p.id = oi.product_id
      WHERE o.status != 'Cancelled'
      GROUP BY p.id
      ORDER BY revenue DESC
      LIMIT 5
    `)
    .all();

  res.json({
    kpis: {
      ...kpis,
      avg_order_value: Math.round((kpis.avg_order_value || 0) * 100) / 100,
      low_stock_count: lowStockCount,
      pending_returns_count: pendingReturnsCount,
      total_customers: totalCustomers
    },
    revenueByDay,
    revenueByCategory,
    statusBreakdown,
    topProducts
  });
});

// 2. Products Management (List, Create, Update, Delete, Variants)
router.get('/products', (_req, res) => {
  const products = db.prepare('SELECT * FROM products ORDER BY id DESC').all();
  const images = db.prepare('SELECT * FROM product_images ORDER BY sort_order ASC, id ASC').all();
  const variants = db.prepare('SELECT * FROM product_variants ORDER BY id ASC').all();

  const imgMap = new Map();
  for (const i of images) {
    if (!imgMap.has(i.product_id)) imgMap.set(i.product_id, []);
    imgMap.get(i.product_id).push(i);
  }
  const varMap = new Map();
  for (const v of variants) {
    if (!varMap.has(v.product_id)) varMap.set(v.product_id, []);
    varMap.get(v.product_id).push(v);
  }

  res.json({
    products: products.map((p) => {
      const pVars = varMap.get(p.id) || [];
      return {
        ...p,
        images: imgMap.get(p.id) || [],
        variants: pVars,
        total_stock: pVars.reduce((sum, v) => sum + v.stock, 0)
      };
    })
  });
});

router.post('/products', (req, res) => {
  const {
    name,
    brand,
    category,
    subcategory,
    description,
    fabric_care = 'Dry clean or gentle cold wash.',
    base_price,
    discount_price = null,
    is_new_arrival = true,
    is_trending = false,
    is_active = true,
    images = [],
    variants = []
  } = req.body || {};

  if (!name?.trim() || !brand?.trim() || !category || !subcategory?.trim() || !description?.trim() || !base_price) {
    return res.status(400).json({ error: 'Name, brand, category, subcategory, description, and base price are required' });
  }

  const baseSlug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  const slug = `${baseSlug}-${Date.now().toString().slice(-4)}`;

  const product = transaction(() => {
    const prodRes = db
      .prepare(`
        INSERT INTO products (slug, name, brand, category, subcategory, description, fabric_care, base_price, discount_price, is_new_arrival, is_trending, is_active)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        slug,
        name.trim(),
        brand.trim(),
        category,
        subcategory.trim(),
        description.trim(),
        fabric_care.trim(),
        Number(base_price),
        discount_price !== null && discount_price !== '' ? Number(discount_price) : null,
        is_new_arrival ? 1 : 0,
        is_trending ? 1 : 0,
        is_active ? 1 : 0
      );

    const productId = Number(prodRes.lastInsertRowid);

    const imgs = images.length ? images : ['/images/men-coat.jpg'];
    imgs.forEach((url, idx) => {
      if (url?.trim()) {
        db.prepare('INSERT INTO product_images (product_id, url, alt, sort_order) VALUES (?, ?, ?, ?)').run(
          productId,
          url.trim(),
          name.trim(),
          idx
        );
      }
    });

    const vars = variants.length
      ? variants
      : [{ size: 'M', color_name: 'Charcoal', color_hex: '#2C2C2A', stock: 10, low_stock_threshold: 4 }];

    vars.forEach((v, idx) => {
      const sku = v.sku?.trim() || `AV-${productId}-${v.size}-${idx + 1}-${Date.now().toString().slice(-3)}`;
      const stock = Math.max(0, Number(v.stock || 0));
      const vRes = db
        .prepare(`
          INSERT INTO product_variants (product_id, size, color_name, color_hex, sku, stock, low_stock_threshold)
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          productId,
          v.size.trim().toUpperCase(),
          v.color_name.trim(),
          v.color_hex || '#1F1F1F',
          sku,
          stock,
          Number(v.low_stock_threshold || 5)
        );

      if (stock > 0) {
        db.prepare(`
          INSERT INTO inventory_transactions (variant_id, product_id, change_qty, previous_stock, new_stock, reason, reference_type, reference_id, note, created_by)
          VALUES (?, ?, ?, 0, ?, 'INITIAL_STOCK', 'product', ?, 'Initial stock on product creation', ?)
        `).run(Number(vRes.lastInsertRowid), productId, stock, stock, String(productId), req.user.id);
      }
    });

    return db.prepare('SELECT * FROM products WHERE id = ?').get(productId);
  });

  res.status(201).json({ product });
});

router.put('/products/:id', (req, res) => {
  const productId = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(productId);
  if (!existing) {
    return res.status(404).json({ error: 'Product not found' });
  }

  const {
    name = existing.name,
    brand = existing.brand,
    category = existing.category,
    subcategory = existing.subcategory,
    description = existing.description,
    fabric_care = existing.fabric_care,
    base_price = existing.base_price,
    discount_price = existing.discount_price,
    is_new_arrival = Boolean(existing.is_new_arrival),
    is_trending = Boolean(existing.is_trending),
    is_active = Boolean(existing.is_active)
  } = req.body || {};

  db.prepare(`
    UPDATE products
    SET name = ?, brand = ?, category = ?, subcategory = ?, description = ?, fabric_care = ?,
        base_price = ?, discount_price = ?, is_new_arrival = ?, is_trending = ?, is_active = ?
    WHERE id = ?
  `).run(
    name.trim(),
    brand.trim(),
    category,
    subcategory.trim(),
    description.trim(),
    fabric_care.trim(),
    Number(base_price),
    discount_price !== null && discount_price !== '' ? Number(discount_price) : null,
    is_new_arrival ? 1 : 0,
    is_trending ? 1 : 0,
    is_active ? 1 : 0,
    productId
  );

  const updated = db.prepare('SELECT * FROM products WHERE id = ?').get(productId);
  res.json({ product: updated });
});

router.delete('/products/:id', (req, res) => {
  const productId = Number(req.params.id);
  const usedInOrder = db.prepare('SELECT id FROM order_items WHERE product_id = ? LIMIT 1').get(productId);
  if (usedInOrder) {
    // Archive product instead of breaking historical order integrity
    db.prepare('UPDATE products SET is_active = 0 WHERE id = ?').run(productId);
    return res.json({ archived: true, message: 'Product has order history and was marked inactive/archived.' });
  }
  db.prepare('DELETE FROM products WHERE id = ?').run(productId);
  res.json({ deleted: true });
});

// 3. Inventory Management (Low-stock alerts, stock adjustments, transaction history)
router.get('/inventory', (_req, res) => {
  const variants = db
    .prepare(`
      SELECT
        pv.*,
        p.name AS product_name,
        p.brand,
        p.category,
        p.is_active
      FROM product_variants pv
      JOIN products p ON p.id = pv.product_id
      ORDER BY pv.stock ASC, p.name ASC
    `)
    .all();

  const lowStock = variants.filter((v) => v.stock <= v.low_stock_threshold);

  const transactions = db
    .prepare(`
      SELECT
        it.*,
        p.name AS product_name,
        pv.size,
        pv.color_name,
        pv.sku,
        u.name AS actor_name
      FROM inventory_transactions it
      JOIN products p ON p.id = it.product_id
      JOIN product_variants pv ON pv.id = it.variant_id
      LEFT JOIN users u ON u.id = it.created_by
      ORDER BY it.created_at DESC, it.id DESC
      LIMIT 100
    `)
    .all();

  res.json({ variants, lowStock, transactions });
});

router.patch('/inventory/variants/:variantId', (req, res) => {
  const variantId = Number(req.params.variantId);
  const { delta, setStock, low_stock_threshold, note = 'Admin inventory adjustment' } = req.body || {};

  const variant = db.prepare('SELECT * FROM product_variants WHERE id = ?').get(variantId);
  if (!variant) {
    return res.status(404).json({ error: 'Variant not found' });
  }

  try {
    const result = transaction(() => {
      if (low_stock_threshold !== undefined) {
        db.prepare('UPDATE product_variants SET low_stock_threshold = ? WHERE id = ?').run(
          Math.max(0, Number(low_stock_threshold)),
          variantId
        );
      }

      let changeQty = 0;
      if (setStock !== undefined && setStock !== null) {
        changeQty = Math.max(0, Number(setStock)) - variant.stock;
      } else if (delta !== undefined && delta !== null) {
        changeQty = Number(delta);
      }

      if (changeQty !== 0) {
        return adjustVariantStock({
          variantId,
          changeQty,
          reason: changeQty > 0 ? 'ADMIN_RESTOCK' : 'ADMIN_ADJUSTMENT',
          referenceType: 'admin',
          referenceId: String(req.user.id),
          note,
          userId: req.user.id
        });
      }

      return { variant: db.prepare('SELECT * FROM product_variants WHERE id = ?').get(variantId) };
    });

    res.json(result);
  } catch (err) {
    res.status(err.status || 400).json({ error: err.message });
  }
});

// 4. Orders & Customers Management
router.get('/orders', (_req, res) => {
  const orders = db
    .prepare(`
      SELECT o.*, u.name AS customer_name, u.email AS customer_email
      FROM orders o
      JOIN users u ON u.id = o.user_id
      ORDER BY o.created_at DESC, o.id DESC
    `)
    .all();

  const items = db.prepare('SELECT * FROM order_items').all();
  const itemMap = new Map();
  for (const i of items) {
    if (!itemMap.has(i.order_id)) itemMap.set(i.order_id, []);
    itemMap.get(i.order_id).push(i);
  }

  res.json({
    orders: orders.map((o) => ({
      ...o,
      shipping_address: JSON.parse(o.shipping_address_json),
      items: itemMap.get(o.id) || []
    }))
  });
});

router.patch('/orders/:id/status', (req, res) => {
  const orderId = Number(req.params.id);
  const { status } = req.body || {};
  const validStatuses = ['Confirmed', 'Packed', 'Shipped', 'Out for Delivery', 'Delivered', 'Cancelled'];
  if (!validStatuses.includes(status)) {
    return res.status(400).json({ error: 'Invalid order status' });
  }

  const existing = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
  if (!existing) {
    return res.status(404).json({ error: 'Order not found' });
  }

  const updated = transaction(() => {
    if (status === 'Cancelled' && existing.status !== 'Cancelled') {
      const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(orderId);
      for (const item of items) {
        adjustVariantStock({
          variantId: item.variant_id,
          changeQty: item.quantity,
          reason: 'ORDER_CANCELLED',
          referenceType: 'order',
          referenceId: existing.order_number,
          note: 'Admin cancelled order; stock restored',
          userId: req.user.id
        });
      }
    }

    db.prepare(`UPDATE orders SET status = ?, updated_at = datetime('now') WHERE id = ?`).run(status, orderId);
    return db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
  });

  res.json({ order: updated });
});

router.get('/customers', (_req, res) => {
  const customers = db
    .prepare(`
      SELECT
        u.id,
        u.name,
        u.email,
        u.phone,
        u.role,
        u.created_at,
        COUNT(CASE WHEN o.status != 'Cancelled' THEN 1 END) AS order_count,
        COALESCE(ROUND(SUM(CASE WHEN o.status != 'Cancelled' THEN o.total_amount ELSE 0 END), 2), 0) AS total_spent,
        MAX(o.created_at) AS last_order_at
      FROM users u
      LEFT JOIN orders o ON o.user_id = u.id
      WHERE u.role = 'customer'
      GROUP BY u.id
      ORDER BY total_spent DESC, u.created_at DESC
    `)
    .all();

  res.json({ customers });
});

// 5. Coupons & Discounts CRUD
router.get('/coupons', (_req, res) => {
  const coupons = db.prepare('SELECT * FROM coupons ORDER BY created_at DESC, id DESC').all();
  res.json({ coupons });
});

router.post('/coupons', (req, res) => {
  const {
    code,
    description = '',
    discount_type,
    discount_value,
    min_order_amount = 0,
    max_discount_amount = null,
    usage_limit = null,
    expires_at = null,
    is_active = true
  } = req.body || {};

  if (!code?.trim() || !['percent', 'flat'].includes(discount_type) || Number(discount_value) <= 0) {
    return res.status(400).json({ error: 'Valid code, discount_type, and positive discount_value are required' });
  }

  const normalized = code.trim().toUpperCase();
  const exists = db.prepare('SELECT id FROM coupons WHERE UPPER(code) = ?').get(normalized);
  if (exists) {
    return res.status(409).json({ error: 'Coupon code already exists' });
  }

  const result = db
    .prepare(`
      INSERT INTO coupons (code, description, discount_type, discount_value, min_order_amount, max_discount_amount, usage_limit, expires_at, is_active)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      normalized,
      description.trim(),
      discount_type,
      Number(discount_value),
      Number(min_order_amount || 0),
      max_discount_amount !== null && max_discount_amount !== '' ? Number(max_discount_amount) : null,
      usage_limit !== null && usage_limit !== '' ? Number(usage_limit) : null,
      expires_at || null,
      is_active ? 1 : 0
    );

  res.status(201).json({ coupon: db.prepare('SELECT * FROM coupons WHERE id = ?').get(result.lastInsertRowid) });
});

router.patch('/coupons/:id', (req, res) => {
  const couponId = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM coupons WHERE id = ?').get(couponId);
  if (!existing) {
    return res.status(404).json({ error: 'Coupon not found' });
  }

  const {
    is_active = Boolean(existing.is_active),
    discount_value = existing.discount_value,
    min_order_amount = existing.min_order_amount,
    description = existing.description
  } = req.body || {};

  db.prepare(`
    UPDATE coupons SET is_active = ?, discount_value = ?, min_order_amount = ?, description = ? WHERE id = ?
  `).run(is_active ? 1 : 0, Number(discount_value), Number(min_order_amount), description.trim(), couponId);

  res.json({ coupon: db.prepare('SELECT * FROM coupons WHERE id = ?').get(couponId) });
});

router.delete('/coupons/:id', (req, res) => {
  db.prepare('DELETE FROM coupons WHERE id = ?').run(Number(req.params.id));
  res.json({ deleted: true });
});

// 6. Returns & Refunds Management
router.get('/returns', (_req, res) => {
  const returns = db
    .prepare(`
      SELECT
        r.*,
        o.order_number,
        u.name AS customer_name,
        u.email AS customer_email,
        oi.product_name,
        oi.size,
        oi.color_name,
        oi.sku,
        oi.variant_id,
        oi.image_url
      FROM returns r
      JOIN orders o ON o.id = r.order_id
      JOIN users u ON u.id = r.user_id
      JOIN order_items oi ON oi.id = r.order_item_id
      ORDER BY r.created_at DESC, r.id DESC
    `)
    .all();
  res.json({ returns });
});

router.patch('/returns/:id', (req, res) => {
  const returnId = Number(req.params.id);
  const { action, refund_status, admin_note = '' } = req.body || {};

  const ret = db
    .prepare(`
      SELECT r.*, o.order_number, oi.variant_id, oi.product_name
      FROM returns r
      JOIN orders o ON o.id = r.order_id
      JOIN order_items oi ON oi.id = r.order_item_id
      WHERE r.id = ?
    `)
    .get(returnId);

  if (!ret) {
    return res.status(404).json({ error: 'Return request not found' });
  }

  const updated = transaction(() => {
    if (action === 'approve') {
      if (ret.status !== 'Requested') {
        const err = new Error(`Return is already ${ret.status}`);
        err.status = 400;
        throw err;
      }

      // Restore returned inventory atomically & log inventory transaction
      adjustVariantStock({
        variantId: ret.variant_id,
        changeQty: ret.quantity,
        reason: 'RETURN_APPROVED',
        referenceType: 'return',
        referenceId: ret.return_number,
        note: `Return ${ret.return_number} approved for ${ret.product_name}`,
        userId: req.user.id
      });

      db.prepare(`
        UPDATE returns
        SET status = 'Approved', refund_status = 'Initiated', admin_note = ?, updated_at = datetime('now')
        WHERE id = ?
      `).run(admin_note.trim() || 'Return approved and refund initiated', returnId);
    } else if (action === 'reject') {
      if (ret.status !== 'Requested') {
        const err = new Error(`Return is already ${ret.status}`);
        err.status = 400;
        throw err;
      }

      db.prepare(`
        UPDATE returns
        SET status = 'Rejected', refund_status = 'Not Applicable', admin_note = ?, updated_at = datetime('now')
        WHERE id = ?
      `).run(admin_note.trim() || 'Return request did not meet eligibility criteria', returnId);
    } else if (refund_status) {
      if (ret.status !== 'Approved') {
        const err = new Error('Refund status can only be updated on approved returns');
        err.status = 400;
        throw err;
      }
      db.prepare(`
        UPDATE returns SET refund_status = ?, admin_note = COALESCE(NULLIF(?, ''), admin_note), updated_at = datetime('now') WHERE id = ?
      `).run(refund_status, admin_note.trim(), returnId);
    } else {
      const err = new Error('Specify action (approve/reject) or refund_status');
      err.status = 400;
      throw err;
    }

    return db.prepare('SELECT * FROM returns WHERE id = ?').get(returnId);
  });

  res.json({ returnRequest: updated });
});

export default router;
