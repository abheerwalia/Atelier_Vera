import express from 'express';
import { db } from '../db/schema.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';

const router = express.Router();

function enrichProducts(rows, userId = null) {
  if (!rows.length) return [];
  const productIds = rows.map((r) => r.id);
  const placeholders = productIds.map(() => '?').join(',');

  const images = db
    .prepare(`SELECT * FROM product_images WHERE product_id IN (${placeholders}) ORDER BY sort_order ASC, id ASC`)
    .all(...productIds);

  const variants = db
    .prepare(`SELECT * FROM product_variants WHERE product_id IN (${placeholders}) ORDER BY id ASC`)
    .all(...productIds);

  const reviewStats = db
    .prepare(`
      SELECT product_id, COUNT(*) AS review_count, ROUND(AVG(rating), 1) AS avg_rating
      FROM reviews
      WHERE product_id IN (${placeholders})
      GROUP BY product_id
    `)
    .all(...productIds);

  const wishSet = new Set();
  if (userId) {
    const wishRows = db
      .prepare(`SELECT product_id FROM wishlist WHERE user_id = ? AND product_id IN (${placeholders})`)
      .all(userId, ...productIds);
    wishRows.forEach((w) => wishSet.add(w.product_id));
  }

  const imageMap = new Map();
  for (const img of images) {
    if (!imageMap.has(img.product_id)) imageMap.set(img.product_id, []);
    imageMap.get(img.product_id).push(img);
  }

  const variantMap = new Map();
  for (const v of variants) {
    if (!variantMap.has(v.product_id)) variantMap.set(v.product_id, []);
    variantMap.get(v.product_id).push(v);
  }

  const statMap = new Map();
  for (const s of reviewStats) {
    statMap.set(s.product_id, s);
  }

  return rows.map((p) => {
    const pVariants = variantMap.get(p.id) || [];
    const totalStock = pVariants.reduce((sum, v) => sum + v.stock, 0);
    const effectivePrice = p.discount_price !== null && p.discount_price !== undefined ? p.discount_price : p.base_price;
    const discountPercent =
      p.discount_price !== null && p.discount_price < p.base_price
        ? Math.round(((p.base_price - p.discount_price) / p.base_price) * 100)
        : 0;
    const stat = statMap.get(p.id);

    return {
      ...p,
      effective_price: effectivePrice,
      discount_percent: discountPercent,
      total_stock: totalStock,
      in_stock: totalStock > 0,
      avg_rating: stat ? Number(stat.avg_rating) : 0,
      review_count: stat ? stat.review_count : 0,
      is_wishlisted: wishSet.has(p.id),
      images: imageMap.get(p.id) || [],
      variants: pVariants
    };
  });
}

router.get('/', optionalAuth, (req, res) => {
  const {
    search = '',
    category = '',
    subcategory = '',
    brand = '',
    size = '',
    color = '',
    minPrice = '',
    maxPrice = '',
    sort = 'newest',
    newArrival = '',
    trending = '',
    inStockOnly = ''
  } = req.query;

  const conditions = ['p.is_active = 1'];
  const params = [];

  if (search.trim()) {
    const q = `%${search.trim().toLowerCase()}%`;
    conditions.push('(LOWER(p.name) LIKE ? OR LOWER(p.brand) LIKE ? OR LOWER(p.description) LIKE ? OR LOWER(p.subcategory) LIKE ?)');
    params.push(q, q, q, q);
  }

  if (category && category !== 'all') {
    conditions.push('LOWER(p.category) = ?');
    params.push(category.toLowerCase());
  }

  if (subcategory && subcategory !== 'all') {
    conditions.push('LOWER(p.subcategory) = ?');
    params.push(subcategory.toLowerCase());
  }

  if (brand && brand !== 'all') {
    const brands = brand.split(',').map((b) => b.trim().toLowerCase()).filter(Boolean);
    if (brands.length) {
      conditions.push(`LOWER(p.brand) IN (${brands.map(() => '?').join(',')})`);
      params.push(...brands);
    }
  }

  if (size && size !== 'all') {
    const sizes = size.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean);
    if (sizes.length) {
      conditions.push(
        `EXISTS (SELECT 1 FROM product_variants pv WHERE pv.product_id = p.id AND UPPER(pv.size) IN (${sizes.map(() => '?').join(',')}) AND pv.stock > 0)`
      );
      params.push(...sizes);
    }
  }

  if (color && color !== 'all') {
    conditions.push(
      'EXISTS (SELECT 1 FROM product_variants pv WHERE pv.product_id = p.id AND LOWER(pv.color_name) LIKE ? AND pv.stock > 0)'
    );
    params.push(`%${color.trim().toLowerCase()}%`);
  }

  if (minPrice !== '' && !Number.isNaN(Number(minPrice))) {
    conditions.push('COALESCE(p.discount_price, p.base_price) >= ?');
    params.push(Number(minPrice));
  }

  if (maxPrice !== '' && !Number.isNaN(Number(maxPrice))) {
    conditions.push('COALESCE(p.discount_price, p.base_price) <= ?');
    params.push(Number(maxPrice));
  }

  if (newArrival === 'true' || newArrival === '1') {
    conditions.push('p.is_new_arrival = 1');
  }

  if (trending === 'true' || trending === '1') {
    conditions.push('p.is_trending = 1');
  }

  if (inStockOnly === 'true' || inStockOnly === '1') {
    conditions.push('EXISTS (SELECT 1 FROM product_variants pv WHERE pv.product_id = p.id AND pv.stock > 0)');
  }

  let orderBy = 'p.created_at DESC, p.id DESC';
  if (sort === 'price_asc') {
    orderBy = 'COALESCE(p.discount_price, p.base_price) ASC, p.id DESC';
  } else if (sort === 'price_desc') {
    orderBy = 'COALESCE(p.discount_price, p.base_price) DESC, p.id DESC';
  } else if (sort === 'popularity') {
    orderBy = 'p.popularity_score DESC, p.id DESC';
  } else if (sort === 'discount') {
    orderBy = 'CASE WHEN p.discount_price IS NOT NULL THEN (p.base_price - p.discount_price) / p.base_price ELSE 0 END DESC';
  }

  const sql = `
    SELECT p.*
    FROM products p
    WHERE ${conditions.join(' AND ')}
    ORDER BY ${orderBy}
  `;

  const rows = db.prepare(sql).all(...params);
  const products = enrichProducts(rows, req.user?.id || null);

  // Facets for filter sidebar
  const brands = db.prepare('SELECT DISTINCT brand FROM products WHERE is_active = 1 ORDER BY brand ASC').all().map((r) => r.brand);
  const subcategories = db
    .prepare('SELECT DISTINCT subcategory FROM products WHERE is_active = 1 ORDER BY subcategory ASC')
    .all()
    .map((r) => r.subcategory);
  const sizes = db
    .prepare('SELECT DISTINCT size FROM product_variants ORDER BY size ASC')
    .all()
    .map((r) => r.size);

  res.json({
    products,
    facets: { brands, subcategories, sizes }
  });
});

router.get('/wishlist', requireAuth, (req, res) => {
  const rows = db
    .prepare(`
      SELECT p.*
      FROM wishlist w
      JOIN products p ON p.id = w.product_id
      WHERE w.user_id = ? AND p.is_active = 1
      ORDER BY w.created_at DESC
    `)
    .all(req.user.id);
  res.json({ products: enrichProducts(rows, req.user.id) });
});

router.post('/wishlist/:productId', requireAuth, (req, res) => {
  const productId = Number(req.params.productId);
  const product = db.prepare('SELECT id FROM products WHERE id = ? AND is_active = 1').get(productId);
  if (!product) {
    return res.status(404).json({ error: 'Product not found' });
  }

  const existing = db.prepare('SELECT id FROM wishlist WHERE user_id = ? AND product_id = ?').get(req.user.id, productId);
  if (existing) {
    db.prepare('DELETE FROM wishlist WHERE id = ?').run(existing.id);
    return res.json({ wishlisted: false });
  }

  db.prepare('INSERT INTO wishlist (user_id, product_id) VALUES (?, ?)').run(req.user.id, productId);
  res.json({ wishlisted: true });
});

router.get('/:idOrSlug', optionalAuth, (req, res) => {
  const { idOrSlug } = req.params;
  const isNumeric = /^\d+$/.test(idOrSlug);
  const row = db
    .prepare(`SELECT * FROM products WHERE ${isNumeric ? 'id = ?' : 'slug = ?'} AND is_active = 1`)
    .get(isNumeric ? Number(idOrSlug) : idOrSlug);

  if (!row) {
    return res.status(404).json({ error: 'Product not found' });
  }

  const [product] = enrichProducts([row], req.user?.id || null);

  const reviews = db
    .prepare(`
      SELECT r.*, u.name AS user_name
      FROM reviews r
      JOIN users u ON u.id = r.user_id
      WHERE r.product_id = ?
      ORDER BY r.created_at DESC, r.id DESC
    `)
    .all(product.id);

  const ratingBreakdown = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  for (const r of reviews) {
    ratingBreakdown[r.rating] = (ratingBreakdown[r.rating] || 0) + 1;
  }

  const relatedRows = db
    .prepare('SELECT * FROM products WHERE category = ? AND id != ? AND is_active = 1 ORDER BY popularity_score DESC LIMIT 4')
    .all(product.category, product.id);

  res.json({
    product: {
      ...product,
      reviews,
      rating_breakdown: ratingBreakdown
    },
    related: enrichProducts(relatedRows, req.user?.id || null)
  });
});

router.post('/:productId/reviews', requireAuth, (req, res) => {
  const productId = Number(req.params.productId);
  const { rating, title, comment } = req.body || {};

  if (!rating || rating < 1 || rating > 5 || !title?.trim() || !comment?.trim()) {
    return res.status(400).json({ error: 'Rating (1-5), title, and review comment are required' });
  }

  const product = db.prepare('SELECT id FROM products WHERE id = ? AND is_active = 1').get(productId);
  if (!product) {
    return res.status(404).json({ error: 'Product not found' });
  }

  const purchased = db
    .prepare(`
      SELECT oi.id
      FROM order_items oi
      JOIN orders o ON o.id = oi.order_id
      WHERE o.user_id = ? AND oi.product_id = ? AND o.status != 'Cancelled'
      LIMIT 1
    `)
    .get(req.user.id, productId);

  const result = db
    .prepare(`
      INSERT INTO reviews (product_id, user_id, rating, title, comment, is_verified_purchase)
      VALUES (?, ?, ?, ?, ?, ?)
    `)
    .run(productId, req.user.id, Number(rating), title.trim(), comment.trim(), purchased ? 1 : 0);

  const review = db
    .prepare(`
      SELECT r.*, u.name AS user_name
      FROM reviews r
      JOIN users u ON u.id = r.user_id
      WHERE r.id = ?
    `)
    .get(result.lastInsertRowid);

  res.status(201).json({ review });
});

export default router;
