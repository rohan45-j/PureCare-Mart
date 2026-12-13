# Backend API Plan & Contracts

**Runtime**: Next.js App Router Route Handlers (`src/app/api/**`)  
**Validation**: Zod schemas (`src/lib/validators/**`)  
**Database & Models**: [DATABASE_PLAN.md](file:///d:/Rohan45/DiaperBazar_Clone/DATABASE_PLAN.md)  
**Architecture**: [PROJECT_ARCHITECTURE.md](file:///d:/Rohan45/DiaperBazar_Clone/PROJECT_ARCHITECTURE.md)

---

## 1. API Conventions & Cross-Cutting Standards

### 1.1 Standard Response Envelope
All JSON endpoints return a consistent typed envelope:

```ts
// Success
{
  "success": true,
  "data": T,
  "meta"?: {
    "page": number,
    "limit": number,
    "total": number,
    "totalPages": number
  }
}

// Error
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR" | "UNAUTHORIZED" | "FORBIDDEN" | "NOT_FOUND" | "CONFLICT" | "RATE_LIMITED" | "INTERNAL_ERROR",
    "message": string,
    "details"?: Record<string, string[]>
  }
}
```

### 1.2 Authentication & Session Cookies
- **Customer Session Cookie**: `customer_session` (`HttpOnly`, `Secure` in prod, `SameSite=Lax`, `Path=/`).
- **Admin Session Cookie**: `admin_session` (`HttpOnly`, `Secure` in prod, `SameSite=Lax`, `Path=/`). Separate cookie + separate `UserSession.scope` (`CUSTOMER` vs `ADMIN`) prevents cross-context session reuse.
- **Anonymous Cart Cookie**: `cart_token` (`HttpOnly`, `SameSite=Lax`, 30-day TTL) paired with `localStorage` cache on the storefront.

### 1.3 Security Middleware Wrapper (`withApiHandler`)
Every API route wraps execution in a shared handler that performs:
1. **Origin / CSRF check** for state-changing methods (`POST`, `PATCH`, `PUT`, `DELETE`).
2. **Rate limiting** on sensitive routes (`/api/auth/*`, `/api/checkout/*`, `/api/storefront/contact`).
3. **Auth & RBAC guard**: `requireCustomer()` for `/api/account/*`, `requireAdminPermission("module:action")` for `/api/admin/*`.
4. **Zod validation** of `query`, `params`, and `body`.
5. **Normalized error mapping** (Prisma unique violations `P2002` → `409`, missing record `P2025` → `404`, never leaking stack traces in production).

---

## 2. Health & Authentication Endpoints

| Method | Endpoint | Auth | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Verifies Next.js server and PostgreSQL (`SELECT 1`) readiness. |
| `POST` | `/api/auth/register` | Public | Registers a `CUSTOMER` account (`name`, `email`/`phone`, `password`), creates `customer_session`, and merges any guest `cart_token`. |
| `POST` | `/api/auth/login` | Public | Authenticates `CUSTOMER` via email or phone + password, issues `customer_session`, merges guest cart. |
| `POST` | `/api/auth/logout` | Customer | Revokes `UserSession` in DB and clears `customer_session` cookie. |
| `GET` | `/api/auth/me` | Customer | Returns active customer profile (`id`, `name`, `email`, `phone`). |
| `POST` | `/api/auth/admin/login` | Public (Rate-limited) | Authenticates `STAFF` user (`email` + `password`), validates `User.status === ACTIVE`, resolves `Role` + `Permission[]`, issues `admin_session`. |
| `POST` | `/api/auth/admin/logout` | Staff | Revokes admin `UserSession` and clears `admin_session`. |
| `GET` | `/api/auth/admin/me` | Staff | Returns staff profile, assigned `Role`, and flattened `permissions: string[]`. |

---

## 3. Storefront Public Endpoints (`/api/storefront/*`)

| Method | Endpoint | Query / Body | Response & Behavior |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/storefront/bootstrap` | — | Returns `StoreSetting` (public fields), `MenuItem` trees (`HEADER`, `FOOTER_QUICK`, `FOOTER_USEFUL`, `MOBILE_DRAWER`), and active `ShippingZone[]`. |
| `GET` | `/api/storefront/home` | — | Returns active `Banner[]` (`HERO`, `PROMO`), featured `Category[]`, and active `ProductTag` sections (`Flash Deals`, `New Arrivals`, `Popular Products`, `Best Sale Products`) with up to 10 products each & countdown metadata. |
| `GET` | `/api/storefront/search` | `?q=&limit=8` | Live autocomplete returning matching active products (`id`, `slug`, `title`, `categoryName`, `primaryImageUrl`, `regularPrice`, `salePrice`). |
| `GET` | `/api/storefront/products` | `?q=&category=&brand=&tag=&minPrice=&maxPrice=&sort=newest\|price_asc\|price_desc\|popular&page=1&limit=16` | Paginated product catalog with active facet counts (`categories`, `brands`). |
| `GET` | `/api/storefront/products/[slug]` | — | Full PDP payload: product details, `ProductImage[]`, `ProductVariant[]` (sizes, color swatches, stock), `Category`, `Brand`, approved `Review[]`, and `relatedProducts[]`. |
| `GET` | `/api/storefront/categories` | `?includeSubcategories=true` | Full category hierarchy with product counts. |
| `GET` | `/api/storefront/brands` | — | Active brands list with product counts. |
| `GET` | `/api/storefront/pages/[slug]` | — | Published `CmsPage` content (`about`, `privacy-policy`, `terms`, `faq`, etc.). |
| `POST` | `/api/storefront/contact` | `{ name, email, phone, subject, message }` | Validates & persists `ContactInquiry`, dispatches admin notification email. |
| `POST` | `/api/storefront/products/[slug]/reviews` | Customer Auth | Submits customer product review (`status: PENDING` for moderation, sets `isVerifiedPurchase` if user has a `DELIVERED` order for this product). |

---

## 4. Cart, Checkout & Payment Endpoints

### 4.1 Cart (`/api/cart/*`)

| Method | Endpoint | Auth | Request / Behavior |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/cart` | Guest (`cart_token`) or Customer | Returns active cart items enriched with live `ProductVariant` price, stock, and totals. |
| `POST` | `/api/cart/items` | Guest or Customer | `{ productId, variantId, quantity }` — Validates variant active & `stockQty >= totalQty`, creates `cart_token` if needed, upserts `CartItem`. |
| `PATCH` | `/api/cart/items/[itemId]` | Guest or Customer | `{ quantity?, selected? }` — Updates item qty (capped at `stockQty`; `0` removes item) or selection state. |
| `DELETE` | `/api/cart/items/[itemId]` | Guest or Customer | Removes line item from `Cart`. |
| `POST` | `/api/cart/merge` | Customer | Merges LocalStorage/guest `items[]` + `cart_token` DB cart into authenticated user's cart. |

### 4.2 Checkout (`/api/checkout/*`)

| Method | Endpoint | Auth | Request / Behavior |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/checkout/quote` | Guest or Customer | `{ items?: [{ variantId, quantity }], shippingZoneId, couponCode? }` — Computes authoritative `subtotal`, `productDiscount`, `couponDiscount`, `shippingFee`, `totalAmount`, and coupon validation feedback without creating an order. |
| `POST` | `/api/checkout/place-order` | Guest or Customer | `{ customerName, customerPhone, customerEmail?, shippingAddress, shippingZoneId, paymentMethod: "COD" \| "BKASH", couponCode?, customerNote?, idempotencyKey }` — Runs atomic Prisma transaction: locks/decrements `ProductVariant.stockQty`, validates coupon, creates `Order` + `OrderItem[]` + `PaymentTransaction`, clears cart, sends confirmation email. Returns `{ orderNumber, paymentAction }`. |

### 4.3 Payments (`/api/payments/*`)

| Method | Endpoint | Auth | Behavior |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/payments/bkash/initiate` | Order Token / Customer | Calls `PaymentGateway.initiate()` for an existing `PENDING` order and returns `{ bkashURL, paymentID }`. |
| `GET` / `POST` | `/api/payments/bkash/callback` | Gateway Callback | Verifies `paymentID` & `status` with bKash `executePayment` / `queryPayment` API, updates `PaymentTransaction` (`PAID` or `FAILED`) and `Order.paymentStatus`, redirects user to `/order-success/[orderNumber]` or retry checkout. |
| `POST` | `/api/payments/webhook/[provider]` | Signed Webhook | Generic provider webhook receiver verifying HMAC signature and idempotency key before updating payment state. |

---

## 5. Customer Account & Order Tracking Endpoints

| Method | Endpoint | Auth | Behavior |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/account/profile` | Customer | Returns profile + saved `CustomerAddress[]`. |
| `PATCH` | `/api/account/profile` | Customer | Updates `name`, `email`, `phone`, or password (requires current password). |
| `POST` / `PATCH` / `DELETE` | `/api/account/addresses` (`/[id]`) | Customer | Manages saved shipping addresses and default zone. |
| `GET` | `/api/account/orders` | Customer | Paginated list of orders belonging to `session.userId`. |
| `GET` | `/api/account/orders/[orderNumber]` | Customer | Single order details + `OrderStatusHistory[]` (strict ownership check: `order.userId === session.userId`). |
| `GET` | `/api/storefront/orders/track` | Public (Phone + Order#) | Allows guest/customer lookup when **both** `orderNumber` and `customerPhone` match exactly (rate-limited, masked address). |
| `GET` / `POST` / `DELETE` | `/api/account/wishlist` | Customer | Lists, toggles, or removes `WishlistItem` entries. |

---

## 6. Admin Endpoints (`/api/admin/*`)

All `/api/admin/**` routes require a valid `admin_session` **and** the explicit RBAC permission listed below. All mutations append a record to `AuditLog`.

### 6.1 Global Shell, Analytics & Reports

| Method | Endpoint | Permission | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/admin/dashboard` | `analytics:read` | Returns KPI metrics (revenue, orders, AOV, active customers, low-stock count), 30-day revenue series, order status distribution, top products, and recent orders. |
| `GET` | `/api/admin/search` | Staff Auth (filtered by role) | Global topbar search across orders (`orderNumber`, `phone`), products (`title`, `sku`), and customers (`name`, `phone`, `email`) scoped by user's readable modules. |
| `GET` / `PATCH` | `/api/admin/notifications` | Staff Auth | Lists unread admin alerts (new orders, low stock, pending reviews) and marks read. |
| `GET` | `/api/admin/reports` | `reports:read` | Queryable revenue, category/brand breakdown, coupon usage, and inventory valuation JSON + `?format=csv` stream export. |

### 6.2 Catalog, Inventory & Merchandising

| Resource | Endpoints | Read Perm | Write / Delete Perm |
| :--- | :--- | :--- | :--- |
| **Products** | `GET/POST /api/admin/products`, `GET/PATCH/DELETE /api/admin/products/[id]` | `products:read` | `products:write`, `products:delete` |
| **Categories** | `GET/POST /api/admin/categories`, `PATCH/DELETE /api/admin/categories/[id]` | `categories:read` | `categories:write`, `categories:delete` |
| **Brands** | `GET/POST /api/admin/brands`, `PATCH/DELETE /api/admin/brands/[id]` | `brands:read` | `brands:write`, `brands:delete` |
| **Inventory** | `GET /api/admin/inventory`, `POST /api/admin/inventory/adjust`, `GET /api/admin/inventory/movements` | `inventory:read` | `inventory:write` |
| **Reviews** | `GET /api/admin/reviews`, `PATCH/DELETE /api/admin/reviews/[id]` | `reviews:read` | `reviews:write`, `reviews:delete` |
| **Media Upload** | `POST /api/admin/media/sign` | `products:write` or `cms:write` | Generates signed Cloudinary / S3 upload parameters. |

### 6.3 Sales, Customers, Shipping & Payments

| Resource | Endpoints | Read Perm | Write Perm |
| :--- | :--- | :--- | :--- |
| **Orders** | `GET /api/admin/orders`, `GET /api/admin/orders/[id]`, `PATCH /api/admin/orders/[id]/status`, `PATCH /api/admin/orders/[id]/notes` | `orders:read` | `orders:write` (validates order state transitions & restores stock if cancelled) |
| **Customers** | `GET /api/admin/customers`, `GET /api/admin/customers/[id]`, `PATCH /api/admin/customers/[id]` | `customers:read` | `customers:write` |
| **Coupons** | `GET/POST /api/admin/coupons`, `PATCH/DELETE /api/admin/coupons/[id]` | `coupons:read` | `coupons:write`, `coupons:delete` |
| **Payments** | `GET /api/admin/payments`, `POST /api/admin/payments/[id]/verify`, `POST /api/admin/payments/[id]/refund` | `payments:read` | `payments:write` |
| **Shipping Zones** | `GET/POST /api/admin/shipping`, `PATCH/DELETE /api/admin/shipping/[id]` | `shipping:read` | `shipping:write` |

### 6.4 CMS, Navigation, Users, Roles & Settings

| Resource | Endpoints | Read Perm | Write Perm |
| :--- | :--- | :--- | :--- |
| **Banners** | `GET/POST /api/admin/banners`, `PATCH/DELETE /api/admin/banners/[id]` | `cms:read` | `cms:write` |
| **CMS Pages** | `GET/POST /api/admin/pages`, `PATCH/DELETE /api/admin/pages/[id]` | `cms:read` | `cms:write` |
| **Menus** | `GET/POST /api/admin/menus`, `PATCH /api/admin/menus/reorder`, `DELETE /api/admin/menus/[id]` | `cms:read` | `cms:write` |
| **Admin Users** | `GET/POST /api/admin/users`, `PATCH/DELETE /api/admin/users/[id]` | `users:read` | `users:write` |
| **Roles & RBAC** | `GET/POST /api/admin/roles`, `PATCH/DELETE /api/admin/roles/[id]`, `GET /api/admin/permissions` | `roles:read` | `roles:write` |
| **Settings** | `GET/PATCH /api/admin/settings` | `settings:read` | `settings:write` |
| **Audit Logs** | `GET /api/admin/audit-logs` | `settings:read` or `users:read` | Read-only immutable log |
