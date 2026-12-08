# Atelier Vera — Full-Stack Apparel E-Commerce Platform

**Atelier Vera** is a full-stack e-commerce web application for men's and women's tailored apparel, built with **React + TypeScript + Tailwind CSS** on the frontend and **Node.js + Express + SQLite (`node:sqlite`)** on the backend.

It covers both core storefront workflows (discovery, variant filtering, cart, coupons, JWT authentication, order tracking) and advanced backend engineering features (atomic per-variant inventory ledger, low-stock alerts, returns & refunds workflow, sales analytics, and Razorpay test-mode payment verification).

---

## Tech Stack

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS v4, React Router v7, Lucide Icons
- **Backend**: Node.js (v24+, native `node:sqlite`), Express, JWT (`jsonwebtoken`), `bcryptjs`, `razorpay`
- **Database**: SQLite with WAL mode, foreign keys, atomic transactions, and single-admin SQLite triggers

---

## Features

### Storefront & Customer Experience
- **Homepage & Discovery**: Editorial hero banner, Men's & Women's category showcase, New Arrivals, Trending Pieces, subcategory pills, and keyword search.
- **Product Catalogue**: Filter by category, subcategory, brand, size, price range, and in-stock status; sort by newest, popularity, price (low-to-high / high-to-low), and discount.
- **Product Details**: Multi-image gallery, interactive color swatches and size selectors, live per-variant stock indicators, Men's/Women's Size Guide modal, wishlist toggle, and customer ratings & reviews.
- **Cart & Checkout**: Slide-over bag drawer + dedicated cart page, live stock validation, free-shipping progress bar (`₹2,999` threshold), coupon validation (`WELCOME15`, `ATELIER500`, `SEASON20`), shipping address book CRUD, and itemized order confirmation.
- **Authentication & Security**:
  - JWT-based authentication with `bcryptjs` password hashing.
  - Registration and login supporting **Email or Phone Number** with strict phone number format validation (`+91` / 10-digit mobile and E.164 validation).
  - Role-based access control restricting admin operations exclusively to the designated administrator account (enforced in middleware, database triggers, and UI).
- **Orders, Tracking & Returns**: Visual order progress timeline (`Confirmed → Packed → Shipped → Out for Delivery → Delivered`), self-service order cancellation (for `Confirmed` / `Packed` orders with automatic stock restoration), and return request submission on delivered items with refund status tracking.

### Admin Dashboard & Operations
- **Sales Analytics**: KPI cards (net revenue, order count, average order value, low-stock count, pending returns), daily revenue trend chart, revenue by category breakdown, and top-selling products.
- **Product & Coupon Management**: Add, edit pricing/discounts, archive/delete products, and create/toggle promotional coupons.
- **Variant-Level Inventory Management**: Tracks stock by size & color (`product_variants`), prevents purchasing unavailable items (`HTTP 409`), automatically decrements stock inside an atomic transaction on verified orders, highlights low-stock alerts with quick restock, and records an immutable audit log in `inventory_transactions` (`INITIAL_STOCK`, `ORDER_PLACED`, `ORDER_CANCELLED`, `RETURN_APPROVED`, `ADMIN_RESTOCK`).
- **Returns & Refunds Queue**: Approve or reject customer return requests, advance refund status (`Pending → Initiated → Refunded`), and automatically restore inventory upon approval.
- **Razorpay Test-Mode Payment Integration**:
  - Supports both live Razorpay Test Keys and built-in interactive Test Mode (`RAZORPAY_DEMO_MODE=true`).
  - Stores pending checkouts as `payment_intents` and **creates orders only after backend HMAC-SHA256 signature verification** (`/api/payments/verify`).
  - Handles and logs failed/cancelled payments without creating orders or decrementing inventory.

---

## Project Structure

```text
E-Commerce Website/
├── package.json
├── backend/
│   ├── .env.example
│   ├── package.json
│   ├── src/
│   │   ├── app.js                  # Express app setup & route mounting
│   │   ├── server.js               # HTTP server entrypoint
│   │   ├── db/
│   │   │   ├── schema.js           # SQLite schema, WAL setup, triggers & transaction helper
│   │   │   └── seed.js             # Idempotent catalog, coupons, orders & sole-admin seeder
│   │   ├── middleware/
│   │   │   └── auth.js             # JWT verification & sole-admin authorization guard
│   │   ├── routes/
│   │   │   ├── auth.js             # Register, login (email/phone), profile & addresses CRUD
│   │   │   ├── products.js         # Catalogue filtering/sorting, PDP, reviews & wishlist
│   │   │   ├── cart.js             # Cart items & coupon validation
│   │   │   ├── payments.js         # Razorpay order creation, HMAC verification & failure logging
│   │   │   ├── orders.js           # Order history, cancellation & return requests
│   │   │   └── admin.js            # Analytics, products, inventory, orders, coupons & returns
│   │   └── utils/
│   │       ├── inventory.js        # Atomic stock adjustment + inventory_transactions logger
│   │       ├── pricing.js          # Cart subtotal, discounts, shipping & 5% GST calculation
│   │       └── validation.js       # Email, phone normalization/validation & sole-admin constant
│   └── tests/
│       └── e2e.test.js             # End-to-end API integration & security test suite
└── frontend/
    ├── index.html
    ├── package.json
    ├── vite.config.ts
    ├── public/images/              # Local studio photography & SVG garment assets
    └── src/
        ├── App.tsx
        ├── index.css
        ├── types/index.ts
        ├── lib/api.ts
        ├── context/
        │   ├── AuthContext.tsx
        │   └── CartContext.tsx
        ├── components/
        │   ├── Navbar.tsx
        │   ├── Footer.tsx
        │   ├── ProductCard.tsx
        │   ├── CartDrawer.tsx
        │   ├── SizeGuideModal.tsx
        │   └── RazorpayTestModal.tsx
        └── pages/
            ├── HomePage.tsx
            ├── CataloguePage.tsx
            ├── ProductDetailPage.tsx
            ├── CartPage.tsx
            ├── CheckoutPage.tsx
            ├── OrderConfirmationPage.tsx
            ├── LoginPage.tsx
            ├── ProfilePage.tsx
            ├── OrdersPage.tsx
            └── AdminPage.tsx
```

---

## Getting Started

### Prerequisites
- **Node.js v24+** (uses built-in `node:sqlite`)
- **npm**

### 1. Install Dependencies
```bash
npm --prefix backend install
npm --prefix frontend install
```

### 2. Configure Environment Variables
Copy `backend/.env.example` to `backend/.env` and update values as needed:
```env
PORT=5000
JWT_SECRET=your_jwt_secret
RAZORPAY_KEY_ID=rzp_test_your_key_id
RAZORPAY_KEY_SECRET=your_key_secret
RAZORPAY_DEMO_MODE=true
CLIENT_URL=http://localhost:5173
```
> Keep `RAZORPAY_DEMO_MODE=true` to use the built-in interactive Razorpay Test Mode modal without external keys, or set `RAZORPAY_DEMO_MODE=false` with your Razorpay Test Keys from the Razorpay Dashboard.

### 3. Seed the Database (Optional — auto-runs on first server start)
```bash
npm run seed
```
To reset and re-seed the database:
```bash
node backend/src/db/seed.js --force
```

### 4. Run Backend & Frontend Locally
Open two terminals from the project root:

**Terminal 1 — Backend API (`http://localhost:5000`)**
```bash
npm run start:backend
```

**Terminal 2 — Frontend Dev Server (`http://localhost:5173`)**
```bash
npm run start:frontend
```

Vite proxies `/api/*` requests to `http://localhost:5000` (configured in `frontend/vite.config.ts`).

---

## Demo Customer & Coupons

- **Customer Demo Account** (also available via the quick-login button on `/login`):
  - **Email**: `maya@example.com`
  - **Password**: `Customer@123`
- **Promo Codes**:
  - `WELCOME15` — 15% off up to ₹1,500 (min order ₹1,999)
  - `ATELIER500` — ₹500 flat off (min order ₹2,999)
  - `SEASON20` — 20% off up to ₹2,500 (min order ₹4,999)

---

## Testing & Build Verification

Run the backend end-to-end integration test suite:
```bash
node --test backend/tests/e2e.test.js
```

Type-check and build the frontend production bundle:
```bash
npm run build:frontend
```

---

## Key API Endpoints

| Area | Endpoints |
| :--- | :--- |
| **Auth & Profile** | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `PUT /api/auth/profile`, `GET/POST/PUT/DELETE /api/auth/addresses` |
| **Products & Reviews** | `GET /api/products`, `GET /api/products/:idOrSlug`, `POST /api/products/:productId/reviews`, `GET/POST /api/products/wishlist` |
| **Cart & Coupons** | `GET /api/cart`, `POST /api/cart/items`, `PATCH/DELETE /api/cart/items/:id`, `POST /api/cart/validate-coupon` |
| **Payments (Razorpay)** | `GET /api/payments/config`, `POST /api/payments/create-order`, `POST /api/payments/verify`, `POST /api/payments/failure` |
| **Orders & Returns** | `GET /api/orders`, `GET /api/orders/:id`, `POST /api/orders/:id/cancel`, `POST /api/orders/:id/returns` |
| **Admin (Restricted)** | `GET /api/admin/analytics`, `GET/POST/PUT/DELETE /api/admin/products`, `GET /api/admin/inventory`, `PATCH /api/admin/inventory/variants/:variantId`, `GET /api/admin/orders`, `PATCH /api/admin/orders/:id/status`, `GET /api/admin/customers`, `GET/POST/PATCH/DELETE /api/admin/coupons`, `GET/PATCH /api/admin/returns` |
