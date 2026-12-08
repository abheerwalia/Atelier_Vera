import { db } from '../db/schema.js';

export function adjustVariantStock({
  variantId,
  changeQty,
  reason,
  referenceType = null,
  referenceId = null,
  note = '',
  userId = null
}) {
  const variant = db
    .prepare('SELECT id, product_id, stock, size, color_name, sku FROM product_variants WHERE id = ?')
    .get(variantId);

  if (!variant) {
    const err = new Error('Product variant not found');
    err.status = 404;
    throw err;
  }

  const previousStock = variant.stock;
  const newStock = previousStock + changeQty;

  if (newStock < 0) {
    const err = new Error(
      `Insufficient stock for ${variant.sku} (${variant.size} / ${variant.color_name}). Available: ${previousStock}`
    );
    err.status = 409;
    throw err;
  }

  db.prepare('UPDATE product_variants SET stock = ? WHERE id = ?').run(newStock, variantId);

  db.prepare(`
    INSERT INTO inventory_transactions
      (variant_id, product_id, change_qty, previous_stock, new_stock, reason, reference_type, reference_id, note, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    variantId,
    variant.product_id,
    changeQty,
    previousStock,
    newStock,
    reason,
    referenceType,
    referenceId ? String(referenceId) : null,
    note,
    userId
  );

  return { previousStock, newStock, variant };
}
