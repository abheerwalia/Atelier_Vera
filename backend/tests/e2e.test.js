import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TEST_DB = path.resolve(__dirname, '../data/test_atelier_vera.sqlite');
for (const suffix of ['', '-wal', '-shm']) {
  try {
    if (fs.existsSync(TEST_DB + suffix)) fs.unlinkSync(TEST_DB + suffix);
  } catch {}
}
process.env.DB_PATH = TEST_DB;
process.env.RAZORPAY_DEMO_MODE = 'true';

const { createApp } = await import('../src/app.js');

let server;
let port;

async function api(urlPath, { method = 'GET', token, body } = {}) {
  return new Promise((resolve, reject) => {
    const payload = body ? JSON.stringify(body) : null;
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    if (payload) headers['Content-Length'] = Buffer.byteLength(payload);

    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        path: `/api${urlPath}`,
        method,
        headers
      },
      (res) => {
        let raw = '';
        res.on('data', (chunk) => { raw += chunk; });
        res.on('end', () => {
          let data = {};
          try {
            data = JSON.parse(raw);
          } catch {}
          resolve({ status: res.statusCode, data });
        });
      }
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

test.before(async () => {
  const app = createApp();
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      port = server.address().port;
      resolve();
    });
  });
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  const { db } = await import('../src/db/schema.js');
  try { db.close(); } catch {}
  for (const suffix of ['', '-wal', '-shm']) {
    try {
      if (fs.existsSync(TEST_DB + suffix)) fs.unlinkSync(TEST_DB + suffix);
    } catch {}
  }
});

test('Full E-Commerce Level 1 & Level 2 End-to-End Flow', async () => {
  // 1. Health & Product Discovery (Search, Filter, Sort)
  const health = await api('/health');
  assert.equal(health.status, 200);
  assert.equal(health.data.ok, true);

  const menProducts = await api('/products?category=men&sort=price_asc');
  assert.equal(menProducts.status, 200);
  assert.ok(menProducts.data.products.length >= 4);
  assert.ok(menProducts.data.products[0].effective_price <= menProducts.data.products[1].effective_price);

  // 2. Customer Auth (Login + Profile + Address)
  const custLogin = await api('/auth/login', {
    method: 'POST',
    body: { email: 'maya@example.com', password: 'Customer@123' }
  });
  assert.equal(custLogin.status, 200);
  assert.ok(custLogin.data.token);
  const custToken = custLogin.data.token;

  const me = await api('/auth/me', { token: custToken });
  assert.equal(me.status, 200);
  assert.ok(me.data.addresses.length >= 1);
  const addressId = me.data.addresses[0].id;

  // 3. Prevent Purchase of Unavailable (Out-of-Stock) Variant
  const coatDetail = await api('/products/charcoal-wool-atelier-overcoat', { token: custToken });
  assert.equal(coatDetail.status, 200);
  const oosVariant = coatDetail.data.product.variants.find((v) => v.stock === 0);
  const inStockVariant = coatDetail.data.product.variants.find((v) => v.size === 'M' && v.color_name === 'Charcoal');
  assert.ok(oosVariant);
  assert.ok(inStockVariant);
  const initialStock = inStockVariant.stock;

  const addOos = await api('/cart/items', {
    method: 'POST',
    token: custToken,
    body: { productId: coatDetail.data.product.id, variantId: oosVariant.id, quantity: 1 }
  });
  assert.equal(addOos.status, 409);

  // 4. Add Valid Variant to Cart + Apply Coupon
  const addValid = await api('/cart/items', {
    method: 'POST',
    token: custToken,
    body: { productId: coatDetail.data.product.id, variantId: inStockVariant.id, quantity: 2 }
  });
  assert.equal(addValid.status, 201);
  assert.equal(addValid.data.items.length, 1);

  const couponRes = await api('/cart/validate-coupon', {
    method: 'POST',
    token: custToken,
    body: { code: 'WELCOME15' }
  });
  assert.equal(couponRes.status, 200);
  assert.equal(couponRes.data.pricing.appliedCoupon.code, 'WELCOME15');
  assert.ok(couponRes.data.pricing.couponDiscount > 0);

  // 5. Razorpay Payment Failure Must NOT Create an Order
  const ordersBeforeFail = (await api('/orders', { token: custToken })).data.orders.length;

  const failIntent = await api('/payments/create-order', {
    method: 'POST',
    token: custToken,
    body: { addressId, couponCode: 'WELCOME15' }
  });
  assert.equal(failIntent.status, 201);

  const badVerify = await api('/payments/verify', {
    method: 'POST',
    token: custToken,
    body: {
      razorpay_order_id: failIntent.data.razorpayOrderId,
      razorpay_payment_id: 'pay_fake123',
      razorpay_signature: 'invalid_signature'
    }
  });
  assert.equal(badVerify.status, 400);

  const ordersAfterFail = (await api('/orders', { token: custToken })).data.orders.length;
  assert.equal(ordersAfterFail, ordersBeforeFail);

  // 6. Verified Razorpay Payment -> Creates Order & Decrements Variant Stock Atomically
  const intent = await api('/payments/create-order', {
    method: 'POST',
    token: custToken,
    body: { addressId, couponCode: 'WELCOME15' }
  });
  assert.equal(intent.status, 201);

  const authSig = await api('/payments/demo-authorize', {
    method: 'POST',
    token: custToken,
    body: { razorpay_order_id: intent.data.razorpayOrderId }
  });
  assert.equal(authSig.status, 200);

  const verified = await api('/payments/verify', {
    method: 'POST',
    token: custToken,
    body: authSig.data
  });
  assert.equal(verified.status, 201);
  assert.equal(verified.data.verified, true);
  const newOrderId = verified.data.order.id;

  // Verify stock decreased by 2
  const coatAfterOrder = await api('/products/charcoal-wool-atelier-overcoat', { token: custToken });
  const variantAfterOrder = coatAfterOrder.data.product.variants.find((v) => v.id === inStockVariant.id);
  assert.equal(variantAfterOrder.stock, initialStock - 2);

  // 7. Cancel Order -> Restores Stock
  const cancelRes = await api(`/orders/${newOrderId}/cancel`, {
    method: 'POST',
    token: custToken,
    body: { reason: 'Testing stock restoration' }
  });
  assert.equal(cancelRes.status, 200);
  assert.equal(cancelRes.data.order.status, 'Cancelled');

  const coatAfterCancel = await api('/products/charcoal-wool-atelier-overcoat', { token: custToken });
  const variantAfterCancel = coatAfterCancel.data.product.variants.find((v) => v.id === inStockVariant.id);
  assert.equal(variantAfterCancel.stock, initialStock);

  // 8. Customer Submits Return Request on Delivered Order
  const mayaOrders = (await api('/orders', { token: custToken })).data.orders;
  const deliveredOrder = mayaOrders.find((o) => o.status === 'Delivered');
  assert.ok(deliveredOrder);
  const deliveredItem = deliveredOrder.items[0];
  const variantBeforeReturn = (await api(`/products/${deliveredItem.product_id}`)).data.product.variants.find(
    (v) => v.id === deliveredItem.variant_id
  );

  const retReq = await api(`/orders/${deliveredOrder.id}/returns`, {
    method: 'POST',
    token: custToken,
    body: {
      orderItemId: deliveredItem.id,
      quantity: 1,
      reason: 'Size / Fit Issue',
      details: 'Sleeves run slightly long'
    }
  });
  assert.equal(retReq.status, 201);
  const returnId = retReq.data.returnRequest.id;

  // 9. Phone Validation & Single-Admin Security Checks
  const badPhoneSignup = await api('/auth/register', {
    method: 'POST',
    body: { name: 'Test User', email: 'badphone@example.com', password: 'Password123', phone: '12345' }
  });
  assert.equal(badPhoneSignup.status, 400);

  const repeatedPhoneSignup = await api('/auth/register', {
    method: 'POST',
    body: { name: 'Test User', email: 'repeat@example.com', password: 'Password123', phone: '9999999999' }
  });
  assert.equal(repeatedPhoneSignup.status, 400);

  const validSignup = await api('/auth/register', {
    method: 'POST',
    body: { name: 'Riya Sharma', email: 'riya@example.com', password: 'Password123', phone: '9876543210' }
  });
  assert.equal(validSignup.status, 201);
  assert.equal(validSignup.data.user.role, 'customer');

  const badPhoneLogin = await api('/auth/login', {
    method: 'POST',
    body: { identifier: '1234', password: 'Password123' }
  });
  assert.equal(badPhoneLogin.status, 400);

  const phoneLogin = await api('/auth/login', {
    method: 'POST',
    body: { identifier: '+91 9876543210', password: 'Password123' }
  });
  assert.equal(phoneLogin.status, 200);
  assert.equal(phoneLogin.data.user.email, 'riya@example.com');

  // Ensure customer cannot access admin routes & old admin account is gone
  const custAdminAttempt = await api('/admin/analytics', { token: custToken });
  assert.equal(custAdminAttempt.status, 403);

  const oldAdminLogin = await api('/auth/login', {
    method: 'POST',
    body: { identifier: 'admin@ateliervera.com', password: 'Admin@123' }
  });
  assert.equal(oldAdminLogin.status, 401);

  // 10. Sole Admin Auth, Analytics, Inventory & Return Approval (Restores Stock + Tracks Refund)
  const adminLogin = await api('/auth/login', {
    method: 'POST',
    body: { identifier: 'abheerwalia11@gmail.com', password: '@Fambpur0701' }
  });
  assert.equal(adminLogin.status, 200);
  assert.equal(adminLogin.data.user.role, 'admin');
  const adminToken = adminLogin.data.token;

  const analytics = await api('/admin/analytics', { token: adminToken });
  assert.equal(analytics.status, 200);
  assert.ok(analytics.data.kpis.total_revenue > 0);
  assert.ok(analytics.data.kpis.low_stock_count > 0);

  const approveRet = await api(`/admin/returns/${returnId}`, {
    method: 'PATCH',
    token: adminToken,
    body: { action: 'approve', admin_note: 'Approved after inspection' }
  });
  assert.equal(approveRet.status, 200);
  assert.equal(approveRet.data.returnRequest.status, 'Approved');
  assert.equal(approveRet.data.returnRequest.refund_status, 'Initiated');

  const markRefunded = await api(`/admin/returns/${returnId}`, {
    method: 'PATCH',
    token: adminToken,
    body: { refund_status: 'Refunded' }
  });
  assert.equal(markRefunded.status, 200);
  assert.equal(markRefunded.data.returnRequest.refund_status, 'Refunded');

  const variantAfterReturn = (await api(`/products/${deliveredItem.product_id}`)).data.product.variants.find(
    (v) => v.id === deliveredItem.variant_id
  );
  assert.equal(variantAfterReturn.stock, variantBeforeReturn.stock + 1);

  const inventoryRes = await api('/admin/inventory', { token: adminToken });
  assert.equal(inventoryRes.status, 200);
  assert.ok(inventoryRes.data.transactions.some((t) => t.reason === 'ORDER_PLACED'));
  assert.ok(inventoryRes.data.transactions.some((t) => t.reason === 'ORDER_CANCELLED'));
  assert.ok(inventoryRes.data.transactions.some((t) => t.reason === 'RETURN_APPROVED'));
});
