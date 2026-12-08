import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { db, initSchema, transaction } from './schema.js';
import { ADMIN_EMAIL } from '../utils/validation.js';

function ensureSoleAdmin() {
  const adminHash = bcrypt.hashSync('@Fambpur0701', 10);

  // 1. Ensure the designated admin user exists first
  let adminRow = db.prepare('SELECT id FROM users WHERE LOWER(email) = ?').get(ADMIN_EMAIL.toLowerCase());
  if (!adminRow) {
    // Check if legacy seeded admin exists and can be cleanly renamed
    const legacyAdmin = db.prepare("SELECT id FROM users WHERE LOWER(email) = 'admin@ateliervera.com'").get();
    if (legacyAdmin) {
      db.prepare("UPDATE users SET email = ?, password_hash = ?, name = ?, role = 'admin' WHERE id = ?").run(
        ADMIN_EMAIL,
        adminHash,
        'Abheer Walia (Admin)',
        legacyAdmin.id
      );
      adminRow = { id: legacyAdmin.id };
    } else {
      const insertedId = Number(
        db
          .prepare('INSERT INTO users (name, email, password_hash, phone, role) VALUES (?, ?, ?, ?, ?)')
          .run('Abheer Walia (Admin)', ADMIN_EMAIL, adminHash, '+919820011223', 'admin').lastInsertRowid
      );
      adminRow = { id: insertedId };
    }
  } else {
    db.prepare("UPDATE users SET role = 'admin', password_hash = ? WHERE id = ?").run(adminHash, adminRow.id);
  }

  // 2. Reassign references & remove/demote any other admin rows so ONLY abheerwalia11@gmail.com has admin role
  const rogueAdmins = db
    .prepare(`SELECT id, email FROM users WHERE role = 'admin' AND id != ?`)
    .all(adminRow.id);

  for (const rogue of rogueAdmins) {
    db.prepare('UPDATE inventory_transactions SET created_by = ? WHERE created_by = ?').run(adminRow.id, rogue.id);
    if (rogue.email.toLowerCase() === 'admin@ateliervera.com') {
      db.prepare('DELETE FROM users WHERE id = ?').run(rogue.id);
    } else {
      db.prepare(`UPDATE users SET role = 'customer' WHERE id = ?`).run(rogue.id);
    }
  }

  return adminRow.id;
}

export function seedDatabase({ force = false } = {}) {
  initSchema();

  const existingUsers = db.prepare('SELECT COUNT(*) AS cnt FROM users').get().cnt;
  if (existingUsers > 0 && !force) {
    ensureSoleAdmin();
    return { seeded: false };
  }

  transaction(() => {
    if (force) {
      db.exec(`
        DELETE FROM returns;
        DELETE FROM inventory_transactions;
        DELETE FROM payments;
        DELETE FROM payment_intents;
        DELETE FROM order_items;
        DELETE FROM orders;
        DELETE FROM cart_items;
        DELETE FROM wishlist;
        DELETE FROM reviews;
        DELETE FROM product_variants;
        DELETE FROM product_images;
        DELETE FROM products;
        DELETE FROM coupons;
        DELETE FROM addresses;
        DELETE FROM users;
      `);
    }

    const custHash = bcrypt.hashSync('Customer@123', 10);

    const adminId = ensureSoleAdmin();

    const mayaId = Number(
      db
        .prepare('INSERT INTO users (name, email, password_hash, phone, role) VALUES (?, ?, ?, ?, ?)')
        .run('Maya Kapoor', 'maya@example.com', custHash, '+919811144556', 'customer').lastInsertRowid
    );

    const arjunId = Number(
      db
        .prepare('INSERT INTO users (name, email, password_hash, phone, role) VALUES (?, ?, ?, ?, ?)')
        .run('Arjun Mehta', 'arjun@example.com', custHash, '+919845077889', 'customer').lastInsertRowid
    );

    // Addresses
    db.prepare(`
      INSERT INTO addresses (user_id, label, full_name, phone, line1, line2, city, state, postal_code, country, is_default)
      VALUES (?, 'Home', 'Maya Kapoor', '+91 98111 44556', '14B Pali Hill Residences', 'Bandra West', 'Mumbai', 'Maharashtra', '400050', 'India', 1)
    `).run(mayaId);

    db.prepare(`
      INSERT INTO addresses (user_id, label, full_name, phone, line1, line2, city, state, postal_code, country, is_default)
      VALUES (?, 'Studio', 'Maya Kapoor', '+91 98111 44556', '302 Ballard Estate Loft', 'Fort', 'Mumbai', 'Maharashtra', '400001', 'India', 0)
    `).run(mayaId);

    db.prepare(`
      INSERT INTO addresses (user_id, label, full_name, phone, line1, line2, city, state, postal_code, country, is_default)
      VALUES (?, 'Home', 'Arjun Mehta', '+91 98450 77889', '42 Indiranagar 100ft Rd', 'HAL 2nd Stage', 'Bengaluru', 'Karnataka', '560038', 'India', 1)
    `).run(arjunId);

    // Products catalog (Men's & Women's tailored apparel)
    const catalog = [
      {
        slug: 'charcoal-wool-atelier-overcoat',
        name: 'Charcoal Double-Breasted Wool Overcoat',
        brand: 'Atelier Vera',
        category: 'men',
        subcategory: 'Outerwear',
        description:
          'Tailored from 100% Italian virgin wool with structured peak lapels, horn buttons, and a full cupro lining for effortless layering over knitwear.',
        fabric_care: '100% Virgin Wool. Specialist dry clean only.',
        base_price: 14999,
        discount_price: 11999,
        is_new_arrival: 1,
        is_trending: 1,
        popularity_score: 98,
        images: ['/images/men-coat.jpg', '/images/hero-editorial.jpg'],
        variants: [
          { size: 'S', color_name: 'Charcoal', color_hex: '#2C2C2A', stock: 8 },
          { size: 'M', color_name: 'Charcoal', color_hex: '#2C2C2A', stock: 12 },
          { size: 'L', color_name: 'Charcoal', color_hex: '#2C2C2A', stock: 3, low_stock_threshold: 5 },
          { size: 'XL', color_name: 'Charcoal', color_hex: '#2C2C2A', stock: 0 },
          { size: 'M', color_name: 'Midnight Navy', color_hex: '#1E2A38', stock: 7 },
          { size: 'L', color_name: 'Midnight Navy', color_hex: '#1E2A38', stock: 5 }
        ]
      },
      {
        slug: 'camel-tailored-wool-blazer',
        name: 'Structured Camel Wool Blazer',
        brand: 'Atelier Vera',
        category: 'women',
        subcategory: 'Outerwear',
        description:
          'An architectural single-breasted blazer crafted in brushed camel wool-blend. Designed with a slightly elongated silhouette and welt pockets.',
        fabric_care: '80% Wool, 20% Polyamide. Dry clean recommended.',
        base_price: 11499,
        discount_price: 9299,
        is_new_arrival: 1,
        is_trending: 1,
        popularity_score: 95,
        images: ['/images/women-blazer.jpg', '/images/hero-editorial.jpg'],
        variants: [
          { size: 'XS', color_name: 'Warm Camel', color_hex: '#B88B61', stock: 6 },
          { size: 'S', color_name: 'Warm Camel', color_hex: '#B88B61', stock: 11 },
          { size: 'M', color_name: 'Warm Camel', color_hex: '#B88B61', stock: 2, low_stock_threshold: 5 },
          { size: 'L', color_name: 'Warm Camel', color_hex: '#B88B61', stock: 5 },
          { size: 'S', color_name: 'Espresso', color_hex: '#3E2B23', stock: 9 },
          { size: 'M', color_name: 'Espresso', color_hex: '#3E2B23', stock: 7 }
        ]
      },
      {
        slug: 'oatmeal-merino-crewneck-knit',
        name: 'Oatmeal Heavyweight Merino Crewneck',
        brand: 'Nordic Loom',
        category: 'men',
        subcategory: 'Knitwear',
        description:
          'Knitted in 5-gauge extra-fine merino wool for substantial warmth without bulk. Features saddle shoulders and ribbed trims.',
        fabric_care: '100% Extra-Fine Merino Wool. Hand wash cold, dry flat.',
        base_price: 6499,
        discount_price: 5199,
        is_new_arrival: 1,
        is_trending: 1,
        popularity_score: 90,
        images: ['/images/men-knit.jpg', '/images/men-coat.jpg'],
        variants: [
          { size: 'S', color_name: 'Oatmeal', color_hex: '#D6CCBE', stock: 10 },
          { size: 'M', color_name: 'Oatmeal', color_hex: '#D6CCBE', stock: 14 },
          { size: 'L', color_name: 'Oatmeal', color_hex: '#D6CCBE', stock: 8 },
          { size: 'XL', color_name: 'Oatmeal', color_hex: '#D6CCBE', stock: 4, low_stock_threshold: 5 },
          { size: 'M', color_name: 'Slate Olive', color_hex: '#596052', stock: 6 }
        ]
      },
      {
        slug: 'espresso-silk-satin-slip-dress',
        name: 'Espresso Bias-Cut Silk Midi Dress',
        brand: 'Sable Line',
        category: 'women',
        subcategory: 'Dresses',
        description:
          'Cut on the bias from luminous mulberry silk satin for a fluid drape that skims the silhouette. Finished with delicate rouleau straps.',
        fabric_care: '100% Mulberry Silk. Dry clean only.',
        base_price: 9899,
        discount_price: 7899,
        is_new_arrival: 1,
        is_trending: 1,
        popularity_score: 93,
        images: ['/images/women-dress.jpg', '/images/women-trench.jpg'],
        variants: [
          { size: 'XS', color_name: 'Espresso', color_hex: '#3A261E', stock: 5 },
          { size: 'S', color_name: 'Espresso', color_hex: '#3A261E', stock: 9 },
          { size: 'M', color_name: 'Espresso', color_hex: '#3A261E', stock: 10 },
          { size: 'L', color_name: 'Espresso', color_hex: '#3A261E', stock: 3, low_stock_threshold: 5 },
          { size: 'S', color_name: 'Champagne', color_hex: '#DFCFAF', stock: 6 },
          { size: 'M', color_name: 'Champagne', color_hex: '#DFCFAF', stock: 0 }
        ]
      },
      {
        slug: 'sand-gabardine-belted-trench',
        name: 'Sand Cotton Gabardine Trench Coat',
        brand: 'Atelier Vera',
        category: 'women',
        subcategory: 'Outerwear',
        description:
          'Water-repellent organic cotton gabardine trench featuring storm flaps, belted cuffs, and a timeless double-breasted front.',
        fabric_care: '100% Organic Cotton Gabardine. Dry clean only.',
        base_price: 13499,
        discount_price: 10999,
        is_new_arrival: 0,
        is_trending: 1,
        popularity_score: 88,
        images: ['/images/women-trench.jpg', '/images/women-blazer.jpg'],
        variants: [
          { size: 'XS', color_name: 'Sand Beige', color_hex: '#CBB89D', stock: 7 },
          { size: 'S', color_name: 'Sand Beige', color_hex: '#CBB89D', stock: 11 },
          { size: 'M', color_name: 'Sand Beige', color_hex: '#CBB89D', stock: 9 },
          { size: 'L', color_name: 'Sand Beige', color_hex: '#CBB89D', stock: 4, low_stock_threshold: 5 },
          { size: 'M', color_name: 'Stone Grey', color_hex: '#8C8B84', stock: 5 }
        ]
      },
      {
        slug: 'sage-linen-atelier-overshirt',
        name: 'Sage Washed Linen Overshirt',
        brand: 'Kora Studio',
        category: 'men',
        subcategory: 'Shirts',
        description:
          'Garment-washed European flax linen overshirt with corozo nut buttons, dual chest utility pockets, and a relaxed boxy cut.',
        fabric_care: '100% European Linen. Machine wash gentle cold.',
        base_price: 4999,
        discount_price: 3999,
        is_new_arrival: 1,
        is_trending: 0,
        popularity_score: 79,
        images: ['/images/men-shirt.svg', '/images/men-knit.jpg'],
        variants: [
          { size: 'S', color_name: 'Sage Olive', color_hex: '#717B65', stock: 12 },
          { size: 'M', color_name: 'Sage Olive', color_hex: '#717B65', stock: 15 },
          { size: 'L', color_name: 'Sage Olive', color_hex: '#717B65', stock: 9 },
          { size: 'XL', color_name: 'Sage Olive', color_hex: '#717B65', stock: 6 },
          { size: 'M', color_name: 'Ivory Chalk', color_hex: '#EAE5DA', stock: 8 }
        ]
      },
      {
        slug: 'raw-indigo-selvedge-jacket',
        name: 'Raw Indigo Selvedge Work Jacket',
        brand: 'Selvedge & Co.',
        category: 'men',
        subcategory: 'Denim',
        description:
          'Constructed from 13.5oz Japanese shuttle-loom selvedge denim with copper rivets, felled seams, and a clean cropped silhouette.',
        fabric_care: '100% Cotton Selvedge Denim. Cold soak inside out.',
        base_price: 7999,
        discount_price: 6799,
        is_new_arrival: 0,
        is_trending: 1,
        popularity_score: 84,
        images: ['/images/men-denim.svg', '/images/men-coat.jpg'],
        variants: [
          { size: 'S', color_name: 'Raw Indigo', color_hex: '#24344D', stock: 6 },
          { size: 'M', color_name: 'Raw Indigo', color_hex: '#24344D', stock: 10 },
          { size: 'L', color_name: 'Raw Indigo', color_hex: '#24344D', stock: 2, low_stock_threshold: 5 },
          { size: 'XL', color_name: 'Raw Indigo', color_hex: '#24344D', stock: 4 },
          { size: 'M', color_name: 'Washed Black', color_hex: '#2A2A2C', stock: 7 }
        ]
      },
      {
        slug: 'ivory-ribbed-cashmere-cardigan',
        name: 'Ivory Ribbed Cashmere Cardigan',
        brand: 'Nordic Loom',
        category: 'women',
        subcategory: 'Knitwear',
        description:
          'Spun from Grade-A Inner Mongolian cashmere in an architectural fisherman rib stitch with tonal mother-of-pearl buttons.',
        fabric_care: '100% Pure Cashmere. Hand wash cold or dry clean.',
        base_price: 8999,
        discount_price: null,
        is_new_arrival: 1,
        is_trending: 0,
        popularity_score: 82,
        images: ['/images/women-cashmere.svg', '/images/women-blazer.jpg'],
        variants: [
          { size: 'XS', color_name: 'Ivory', color_hex: '#F0ECE1', stock: 6 },
          { size: 'S', color_name: 'Ivory', color_hex: '#F0ECE1', stock: 9 },
          { size: 'M', color_name: 'Ivory', color_hex: '#F0ECE1', stock: 8 },
          { size: 'L', color_name: 'Ivory', color_hex: '#F0ECE1', stock: 5 },
          { size: 'S', color_name: 'Heather Grey', color_hex: '#9B9A96', stock: 7 }
        ]
      },
      {
        slug: 'pleated-wide-leg-wool-trousers',
        name: 'Pleated Wide-Leg Tailored Trousers',
        brand: 'Kora Studio',
        category: 'women',
        subcategory: 'Trousers',
        description:
          'High-waisted double-pleat trousers with a fluid wide-leg drape, pressed center creases, and concealed hook-and-bar closure.',
        fabric_care: '96% Virgin Wool, 4% Elastane. Dry clean.',
        base_price: 5999,
        discount_price: 4799,
        is_new_arrival: 0,
        is_trending: 1,
        popularity_score: 86,
        images: ['/images/women-trousers.svg', '/images/women-trench.jpg'],
        variants: [
          { size: 'XS', color_name: 'Charcoal', color_hex: '#313230', stock: 8 },
          { size: 'S', color_name: 'Charcoal', color_hex: '#313230', stock: 12 },
          { size: 'M', color_name: 'Charcoal', color_hex: '#313230', stock: 10 },
          { size: 'L', color_name: 'Charcoal', color_hex: '#313230', stock: 6 },
          { size: 'M', color_name: 'Taupe', color_hex: '#8B7D70', stock: 4 }
        ]
      },
      {
        slug: 'tailored-chino-tapered-trousers',
        name: 'Tapered Cotton Twill Chinos',
        brand: 'Selvedge & Co.',
        category: 'men',
        subcategory: 'Trousers',
        description:
          'Crisp brushed Japanese cotton twill trousers with a comfortable mid-rise, subtle taper, and reinforced horn-button waistband.',
        fabric_care: '100% Combed Cotton Twill. Machine wash cold.',
        base_price: 4499,
        discount_price: 3499,
        is_new_arrival: 0,
        is_trending: 0,
        popularity_score: 75,
        images: ['/images/men-trousers.svg', '/images/men-knit.jpg'],
        variants: [
          { size: 'S', color_name: 'Khaki Stone', color_hex: '#B7A992', stock: 10 },
          { size: 'M', color_name: 'Khaki Stone', color_hex: '#B7A992', stock: 13 },
          { size: 'L', color_name: 'Khaki Stone', color_hex: '#B7A992', stock: 9 },
          { size: 'XL', color_name: 'Khaki Stone', color_hex: '#B7A992', stock: 5 },
          { size: 'M', color_name: 'Obsidian', color_hex: '#1C1C1B', stock: 11 }
        ]
      }
    ];

    const productIds = [];
    const variantRecords = [];

    for (const item of catalog) {
      const pRes = db
        .prepare(`
          INSERT INTO products (slug, name, brand, category, subcategory, description, fabric_care, base_price, discount_price, is_new_arrival, is_trending, is_active, popularity_score)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
        `)
        .run(
          item.slug,
          item.name,
          item.brand,
          item.category,
          item.subcategory,
          item.description,
          item.fabric_care,
          item.base_price,
          item.discount_price,
          item.is_new_arrival,
          item.is_trending,
          item.popularity_score
        );
      const productId = Number(pRes.lastInsertRowid);
      productIds.push({ id: productId, ...item });

      item.images.forEach((url, idx) => {
        db.prepare('INSERT INTO product_images (product_id, url, alt, sort_order) VALUES (?, ?, ?, ?)').run(
          productId,
          url,
          `${item.name} view ${idx + 1}`,
          idx
        );
      });

      item.variants.forEach((v, idx) => {
        const sku = `AV-${productId}-${v.size}-${v.color_name.slice(0, 3).toUpperCase()}-${idx + 1}`;
        const vRes = db
          .prepare(`
            INSERT INTO product_variants (product_id, size, color_name, color_hex, sku, stock, low_stock_threshold)
            VALUES (?, ?, ?, ?, ?, ?, ?)
          `)
          .run(productId, v.size, v.color_name, v.color_hex, sku, v.stock, v.low_stock_threshold || 5);

        const variantId = Number(vRes.lastInsertRowid);
        variantRecords.push({
          id: variantId,
          product_id: productId,
          product_name: item.name,
          brand: item.brand,
          image_url: item.images[0],
          unit_price: item.discount_price ?? item.base_price,
          sku,
          ...v
        });

        if (v.stock > 0) {
          db.prepare(`
            INSERT INTO inventory_transactions (variant_id, product_id, change_qty, previous_stock, new_stock, reason, reference_type, reference_id, note, created_by)
            VALUES (?, ?, ?, 0, ?, 'INITIAL_STOCK', 'seed', 'initial', 'Initial catalog stock', ?)
          `).run(variantId, productId, v.stock, v.stock, adminId);
        }
      });
    }

    // Reviews
    const sampleReviews = [
      {
        productIdx: 0,
        userId: arjunId,
        rating: 5,
        title: 'Impeccable drape and weight',
        comment: 'The virgin wool feels substantial and the shoulder tailoring looks bespoke. Worth every rupee.',
        verified: 1
      },
      {
        productIdx: 0,
        userId: mayaId,
        rating: 5,
        title: 'Gifted to my partner — flawless fit',
        comment: 'True to size in M with enough room for a fine knit underneath.',
        verified: 1
      },
      {
        productIdx: 1,
        userId: mayaId,
        rating: 5,
        title: 'Effortless everyday tailoring',
        comment: 'Warm camel shade goes with everything. Stitching and lining are top notch.',
        verified: 1
      },
      {
        productIdx: 2,
        userId: arjunId,
        rating: 4,
        title: 'Warm and breathable merino',
        comment: 'Soft against the skin with zero itchiness. Slightly relaxed fit.',
        verified: 1
      },
      {
        productIdx: 3,
        userId: mayaId,
        rating: 5,
        title: 'Gorgeous bias cut',
        comment: 'The espresso silk catches light subtly without being overly glossy.',
        verified: 1
      }
    ];

    for (const r of sampleReviews) {
      db.prepare(`
        INSERT INTO reviews (product_id, user_id, rating, title, comment, is_verified_purchase)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(productIds[r.productIdx].id, r.userId, r.rating, r.title, r.comment, r.verified);
    }

    // Wishlist item for Maya
    db.prepare('INSERT INTO wishlist (user_id, product_id) VALUES (?, ?)').run(mayaId, productIds[4].id);

    // Coupons
    db.prepare(`
      INSERT INTO coupons (code, description, discount_type, discount_value, min_order_amount, max_discount_amount, usage_limit, used_count, expires_at, is_active)
      VALUES
        ('WELCOME15', '15% off on your order (up to ₹1,500)', 'percent', 15, 1999, 1500, 500, 12, '2027-12-31T23:59:59Z', 1),
        ('ATELIER500', 'Flat ₹500 off on orders above ₹2,999', 'flat', 500, 2999, NULL, 200, 5, '2027-12-31T23:59:59Z', 1),
        ('SEASON20', '20% seasonal archive discount above ₹4,999', 'percent', 20, 4999, 2500, 100, 3, '2027-12-31T23:59:59Z', 1)
    `).run();

    // Historical orders across dates for rich analytics & immediate testing of Tracking, Cancellation & Returns
    const mayaAddress = JSON.stringify({
      label: 'Home',
      full_name: 'Maya Kapoor',
      phone: '+91 98111 44556',
      line1: '14B Pali Hill Residences',
      line2: 'Bandra West',
      city: 'Mumbai',
      state: 'Maharashtra',
      postal_code: '400050',
      country: 'India'
    });

    const arjunAddress = JSON.stringify({
      label: 'Home',
      full_name: 'Arjun Mehta',
      phone: '+91 98450 77889',
      line1: '42 Indiranagar 100ft Rd',
      line2: 'HAL 2nd Stage',
      city: 'Bengaluru',
      state: 'Karnataka',
      postal_code: '560038',
      country: 'India'
    });

    const historicalOrders = [
      {
        order_number: 'AV-2026-104218',
        user_id: mayaId,
        status: 'Delivered',
        daysAgo: 6,
        address: mayaAddress,
        items: [variantRecords[7], variantRecords[19]], // Camel Blazer S + Espresso Silk Dress M
        coupon_code: 'ATELIER500',
        coupon_discount: 500
      },
      {
        order_number: 'AV-2026-104305',
        user_id: arjunId,
        status: 'Delivered',
        daysAgo: 4,
        address: arjunAddress,
        items: [variantRecords[1], variantRecords[13]], // Charcoal Overcoat M + Oatmeal Merino M
        coupon_code: null,
        coupon_discount: 0
      },
      {
        order_number: 'AV-2026-104412',
        user_id: arjunId,
        status: 'Shipped',
        daysAgo: 2,
        address: arjunAddress,
        items: [variantRecords[33]], // Raw Indigo Jacket M
        coupon_code: 'WELCOME15',
        coupon_discount: 1020
      },
      {
        order_number: 'AV-2026-104519',
        user_id: mayaId,
        status: 'Confirmed',
        daysAgo: 0,
        address: mayaAddress,
        items: [variantRecords[24]], // Sand Trench Coat S
        coupon_code: null,
        coupon_discount: 0
      }
    ];

    let deliveredOrderItemIdForReturn = null;
    let deliveredOrderIdForReturn = null;

    for (const ho of historicalOrders) {
      const subtotal = ho.items.reduce((s, i) => s + i.unit_price, 0);
      const net = Math.max(0, subtotal - ho.coupon_discount);
      const shipping = net >= 2999 ? 0 : 199;
      const tax = Math.round(net * 0.05 * 100) / 100;
      const total = Math.round((net + shipping + tax) * 100) / 100;

      const oRes = db
        .prepare(`
          INSERT INTO orders (
            order_number, user_id, status, subtotal, item_discount,
            coupon_code, coupon_discount, shipping_fee, tax_amount, total_amount,
            shipping_address_json, payment_status, razorpay_order_id, razorpay_payment_id, tracking_number,
            created_at, updated_at
          )
          VALUES (?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, 'paid', ?, ?, ?, datetime('now', ?), datetime('now', ?))
        `)
        .run(
          ho.order_number,
          ho.user_id,
          ho.status,
          subtotal,
          ho.coupon_code,
          ho.coupon_discount,
          shipping,
          tax,
          total,
          ho.address,
          `order_seed_${ho.order_number}`,
          `pay_seed_${ho.order_number}`,
          `TRK${ho.order_number.slice(-6)}`,
          `-${ho.daysAgo} days`,
          `-${ho.daysAgo} days`
        );

      const orderId = Number(oRes.lastInsertRowid);
      for (const item of ho.items) {
        const oiRes = db
          .prepare(`
            INSERT INTO order_items (
              order_id, product_id, variant_id, product_name, brand, image_url,
              size, color_name, color_hex, sku, unit_price, quantity, line_total
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
          `)
          .run(
            orderId,
            item.product_id,
            item.id,
            item.product_name,
            item.brand,
            item.image_url,
            item.size,
            item.color_name,
            item.color_hex,
            item.sku,
            item.unit_price,
            item.unit_price
          );

        if (ho.user_id === mayaId && ho.status === 'Delivered' && !deliveredOrderItemIdForReturn) {
          deliveredOrderItemIdForReturn = Number(oiRes.lastInsertRowid);
          deliveredOrderIdForReturn = orderId;
        }
      }
    }

    // Seed 1 pending return request on Arjun's delivered order so Admin Returns tab has an active request immediately,
    // while Maya's Delivered order remains available to submit a fresh return from the storefront!
    const arjunDelivered = db.prepare(`SELECT id FROM orders WHERE order_number = 'AV-2026-104305'`).get();
    const arjunItem = db.prepare('SELECT * FROM order_items WHERE order_id = ? LIMIT 1').get(arjunDelivered.id);
    db.prepare(`
      INSERT INTO returns (return_number, order_id, order_item_id, user_id, quantity, reason, details, status, refund_status, refund_amount)
      VALUES ('RET-2026-88412', ?, ?, ?, 1, 'Size / Fit Issue', 'Need one size larger across the shoulders.', 'Requested', 'Pending', ?)
    `).run(arjunDelivered.id, arjunItem.id, arjunId, arjunItem.unit_price);
  });

  return { seeded: true };
}

if (process.argv[1] && process.argv[1].endsWith('seed.js')) {
  const force = process.argv.includes('--force');
  const res = seedDatabase({ force });
  console.log('Seed complete:', res);
}
