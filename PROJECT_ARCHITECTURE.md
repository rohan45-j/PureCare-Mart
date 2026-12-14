# Project Architecture Specification

**Project**: Full-Stack E-Commerce Platform (Inspired by DiaperBazar Reference Analysis)  
**Design Reference**: [REFERENCE_ANALYSIS.md](file:///d:/Rohan45/DiaperBazar_Clone/REFERENCE_ANALYSIS.md)  
**Status**: Architecture & Design Phase (No implementation files created yet)

---

## 1. Architectural Overview & Core Principles

This platform is a production-oriented, full-stack B2C e-commerce system built on **Next.js (App Router)** and **TypeScript**, combining a fast, conversion-focused **Customer Storefront** with a completely independent, permission-governed **Admin Dashboard**.

### Key Architectural Principles
1. **Strict Storefront / Admin Isolation**: The storefront (`src/app/(storefront)`) and admin portal (`src/app/admin`) use separate route groups, separate root-level layouts, separate authentication flows, and separate navigation shells so admin bundle code and UI never leak into customer pages.
2. **Server-Authoritative Commerce**: Prices, discounts, coupon rules, shipping fees (e.g., Inside Dhaka vs. Outside Dhaka), stock availability, and order totals are **always** computed and verified on the server from PostgreSQL via Prisma—never trusted from client payloads.
3. **Layered Modular Monolith**: Clear separation between HTTP transport (`src/app/api/**`), validation (`src/lib/validators/**`), business domain services (`src/services/**`), database access (`src/lib/db/**` + Prisma), and external provider adapters (`src/lib/storage`, `src/lib/email`, `src/lib/payments`).
4. **Progressive & Responsive UX**: Server Components (RSC) render SEO-critical pages (`/`, `/products`, `/categories/[slug]`, `/brands/[slug]`, `/product/[slug]`, CMS pages) with fast initial paint, while interactive surfaces (live search autocomplete, variant picker, cart drawer/sync, checkout calculator, admin analytics/tables) use focused Client Components.
5. **Original Branding & Clean Asset Pipeline**: Uses an original storefront brand identity (configurable via Store Settings & Media Library) while preserving the proven layout, color system (`#F05C4F` primary coral, `#128C7E` secondary teal), `Satoshi` typography, and mobile-first commerce ergonomics documented in [REFERENCE_ANALYSIS.md](file:///d:/Rohan45/DiaperBazar_Clone/REFERENCE_ANALYSIS.md).

---

## 2. Technology Stack

| Layer | Technology | Rationale & Usage |
| :--- | :--- | :--- |
| **Framework** | **Next.js (App Router, TypeScript)** | Unified full-stack React framework with RSC for SEO/performance, Route Handlers for REST APIs, and Middleware for edge route guards. |
| **UI & Styling** | **Tailwind CSS + Lucide React** | Utility-first styling with CSS variables (`--color-primary`, `--color-secondary`, etc.), responsive breakpoints (`sm`/`md`/`lg`/`xl`), and crisp vector icons. |
| **Validation** | **Zod** | Shared runtime schema validation for API request bodies, query params, forms, and environment variables. |
| **Database & ORM** | **PostgreSQL + Prisma ORM** | ACID transactions for inventory reservation & order creation, relational integrity for variants/orders/RBAC, type-safe queries & migrations. |
| **Authentication** | **HTTP-only Signed Session / JWT + Argon2id (or bcrypt)** | Stateless/hybrid revocable session cookies (`HttpOnly`, `Secure`, `SameSite=Lax`), password hashing, and database-backed session revocation for admin & customer accounts. |
| **Authorization** | **Custom RBAC (`role` → `permissions`)** | Fine-grained `resource:action` permission matrix enforced in Middleware, Server Components, and API Route Handlers. |
| **Media Storage** | **Cloudinary (or S3-Compatible + CDN)** | Direct signed uploads from Admin, automatic WebP/AVIF delivery, responsive `w=` sizing, and folder organization (`/products`, `/banners`, `/categories`, `/brands`). |
| **Email Service** | **Resend / Nodemailer (SMTP Adapter)** | Abstracted `EmailProvider` interface for transactional emails (order confirmation, status updates, password reset, admin low-stock/new-order alerts). |
| **Payments** | **Provider Adapter Architecture** | Native **Cash on Delivery (COD)** + **bKash Tokenized Checkout** adapter + extensible gateway interface (e.g., SSLCommerz/Nagad) with webhook/callback verification. |
| **Cart Persistence** | **LocalStorage + PostgreSQL Hybrid** | Guest carts persist in `localStorage` + anonymous `cart_token` cookie; authenticated users persist in PostgreSQL (`Cart`/`CartItem`) with deterministic merge on login. |

---

## 3. Directory & Project Structure

```text
diaperbazar-clone/
├── prisma/
│   ├── schema.prisma                 # PostgreSQL schema (Catalog, Commerce, CMS, RBAC, Audit)
│   ├── migrations/                   # Versioned Prisma migrations
│   └── seed.ts                       # Seed roles, permissions, shipping zones, settings, sample catalog
├── public/
│   └── fonts/                        # Satoshi font files & fallback static assets
├── src/
│   ├── proxy.ts                      # Edge route protection (/admin/*, /account/*), security headers (Next 16 "proxy" convention)
│   ├── app/
│   │   ├── layout.tsx                # Root font loading (Satoshi), global CSS variables, toast provider
│   │   ├── globals.css               # Tailwind directives + theme design tokens
│   │   │
│   │   ├── (storefront)/             # Customer-facing route group (shares StorefrontLayout)
│   │   │   ├── layout.tsx            # Fixed Header, Mobile Bottom Nav, Footer, CartProvider
│   │   │   ├── page.tsx              # / — Hero Carousel, Categories, Tag Sections w/ Timers
│   │   │   ├── products/page.tsx     # /products — Full catalog, filters, sort, pagination
│   │   │   ├── categories/[slug]/page.tsx  # /categories/[slug]
│   │   │   ├── brands/[slug]/page.tsx      # /brands/[slug]
│   │   │   ├── product/[slug]/page.tsx     # /product/[slug] — PDP (gallery, variants, reviews, related)
│   │   │   ├── search/page.tsx       # /search — Search results + filters
│   │   │   ├── cart/page.tsx         # /cart — Cart items, summary, You May Like
│   │   │   ├── checkout/page.tsx     # /checkout — Single-page Easy Checkout (COD / bKash)
│   │   │   ├── order-success/[orderNumber]/page.tsx # Order confirmation receipt
│   │   │   ├── login/page.tsx        # Customer login
│   │   │   ├── signup/page.tsx       # Customer registration
│   │   │   ├── account/
│   │   │   │   ├── layout.tsx        # Protected customer account shell
│   │   │   │   ├── page.tsx          # /account — Profile, default address, wishlist preview
│   │   │   │   └── orders/page.tsx   # /account/orders — Order history & tracking details
│   │   │   ├── about/page.tsx        # /about (CMS-backed or structured page)
│   │   │   ├── contact/page.tsx      # /contact (Inquiry form + store contact info)
│   │   │   ├── privacy-policy/page.tsx
│   │   │   └── terms/page.tsx
│   │   │
│   │   ├── admin/                    # Independent Admin Portal (NO storefront header/footer)
│   │   │   ├── login/
│   │   │   │   ├── layout.tsx        # Minimal centered auth shell
│   │   │   │   └── page.tsx          # /admin/login
│   │   │   └── (dashboard)/
│   │   │       ├── layout.tsx        # Independent Admin Shell (Sidebar, Topbar, Notifications, RBAC guard)
│   │   │       ├── page.tsx          # /admin — Analytics dashboard
│   │   │       ├── products/page.tsx # /admin/products (+ create/edit drawers or subroutes)
│   │   │       ├── categories/page.tsx
│   │   │       ├── brands/page.tsx
│   │   │       ├── orders/page.tsx
│   │   │       ├── customers/page.tsx
│   │   │       ├── inventory/page.tsx
│   │   │       ├── coupons/page.tsx
│   │   │       ├── banners/page.tsx
│   │   │       ├── pages/page.tsx
│   │   │       ├── menus/page.tsx
│   │   │       ├── reviews/page.tsx
│   │   │       ├── payments/page.tsx
│   │   │       ├── shipping/page.tsx
│   │   │       ├── reports/page.tsx
│   │   │       ├── users/page.tsx
│   │   │       ├── roles/page.tsx
│   │   │       └── settings/page.tsx
│   │   │
│   │   └── api/                      # Backend REST APIs (Route Handlers)
│   │       ├── health/route.ts
│   │       ├── auth/                 # Customer & Admin login, logout, me, register, refresh
│   │       ├── storefront/           # Home feed, menus, search autocomplete, public catalog, reviews, contact
│   │       ├── cart/                 # Cart read, add, update, remove, merge
│   │       ├── checkout/             # Quote preview, coupon apply, order placement
│   │       ├── payments/             # bKash create/execute/callback & webhook endpoints
│   │       ├── account/              # Profile, addresses, customer orders, wishlist
│   │       └── admin/                # RBAC-protected CRUD & reporting endpoints
│   │
│   ├── components/
│   │   ├── ui/                       # Shared primitives: Button, Input, Badge, Modal, Drawer, Table, Skeleton, Tabs, Toast
│   │   ├── storefront/               # Header, SearchAutocomplete, HeroCarousel, CategoryGrid, ProductCard, CountdownTimer, FilterSidebar, PdpGallery, VariantSelector, CartSummary, CheckoutForm, MobileBottomNav, Footer
│   │   └── admin/                    # AdminSidebar, AdminTopbar, GlobalAdminSearch, NotificationBell, ProfileDropdown, KpiCard, SalesChart, DataTable, ImageUploader, RichTextEditor, RolePermissionMatrix
│   │
│   ├── services/                     # Domain business logic (framework-agnostic TS)
│   │   ├── auth.service.ts
│   │   ├── rbac.service.ts
│   │   ├── catalog.service.ts
│   │   ├── inventory.service.ts
│   │   ├── cart.service.ts
│   │   ├── coupon.service.ts
│   │   ├── shipping.service.ts
│   │   ├── order.service.ts
│   │   ├── payment.service.ts
│   │   ├── cms.service.ts
│   │   ├── analytics.service.ts
│   │   └── audit.service.ts
│   │
│   └── lib/
│       ├── db/prisma.ts              # Singleton PrismaClient
│       ├── auth/                     # Password hashing, JWT/session signing, cookie helpers, guards
│       ├── storage/                  # Cloudinary & S3 adapter + signed upload helpers
│       ├── email/                    # Resend/SMTP adapter + HTML email templates
│       ├── payments/                 # PaymentGateway interface + COD + bKash adapter
│       ├── validators/               # Zod schemas shared by API + forms
│       ├── utils/                    # Currency formatter (BDT ৳), slugify, error classes, pagination
│       └── constants/                # Permissions catalog, order state machine, theme tokens
```

---

## 4. Customer & Admin Route Architecture

### 4.1 Customer Storefront Routes (`src/app/(storefront)`)
All requested customer routes are grouped under `(storefront)` so they share the storefront shell (Fixed Header, Live Search, Footer, Mobile Bottom Nav) while keeping individual page concerns modular:

| Route | Rendering Strategy | Purpose & Key Features |
| :--- | :--- | :--- |
| `/` | RSC (ISR / dynamic config) | Hero banner carousel, 6-col (desktop) / 3-col (tablet) / 2-col (mobile) Categories strip, Tag sections (`Flash Deals`, `New Arrivals`, `Popular Products`, `Best Sale Products`) with live countdown timers. |
| `/products` | RSC + Client Filters | Full catalog with category/subcategory accordion, brand multi-filter, price range, sort dropdown (UX upgrade over reference), and pagination. |
| `/categories/[slug]` | RSC + Client Filters | Category-scoped listing displaying subcategory pills, brand filters within category, SEO metadata, and breadcrumb trail. |
| `/brands/[slug]` | RSC + Client Filters | Brand landing header + filtered product grid for that brand. |
| `/product/[slug]` | RSC + Client Interactive | 3-column desktop PDP: image gallery with zoom/thumbnails, size & color swatch variants, qty stepper, `Add to Cart` + `Order Now`, specs/description tabs, customer reviews, and related products. |
| `/search` | RSC + Client Filters | Search results for `?q=` with category/brand facets and spelling/empty-state suggestions. |
| `/cart` | Client + Server Hydration | Selectable cart table, qty steppers, item removal, Order Summary box, and `You May Like` cross-sell grid. |
| `/checkout` | Client + Server Validation | Single-page Easy Checkout (guest-friendly): delivery address form, Dhaka Inside/Outside zone selector, COD & bKash payment cards, live qty edit, coupon input, and server-verified order creation. |
| `/account` | Protected RSC | Customer profile info, saved shipping addresses, and quick link to wishlist & orders. |
| `/account/orders` | Protected RSC | Paginated customer order history, item breakdown, payment status, and live fulfillment timeline. |
| `/about` | RSC (CMS-backed) | Store story & value proposition loaded from `CmsPage` (`slug: "about"`), with fallback structured content. |
| `/contact` | RSC + Client Form | Store contact info (email, phone, WhatsApp, Dhaka address) + validated contact inquiry form persisting/emailing support. |
| `/privacy-policy` | RSC (CMS-backed) | Legal privacy policy loaded from `CmsPage` (`slug: "privacy-policy"`). |
| `/terms` | RSC (CMS-backed) | Terms & conditions loaded from `CmsPage` (`slug: "terms"`). |

*(Supporting storefront routes `/login`, `/signup`, `/order-success/[orderNumber]`, and `/my-wishlist` integrate smoothly with the header utility bar and checkout flow).*

### 4.2 Admin Dashboard Routes (`src/app/admin`)
The admin panel uses an **independent layout** (`src/app/admin/(dashboard)/layout.tsx`) completely detached from the storefront layout:

| Route | Required Permission | Purpose |
| :--- | :--- | :--- |
| `/admin/login` | Public (unauthenticated admin) | Dedicated admin sign-in page with rate-limiting and RBAC staff verification. |
| `/admin` | `analytics:read` | Executive dashboard: KPI cards, revenue/orders chart, order pipeline summary, low-stock alerts, recent orders. |
| `/admin/products` | `products:read` | Product catalog table, variant builder (size/color/SKU/stock/price), media uploader, tag assignment. |
| `/admin/categories` | `categories:read` | Hierarchical category & subcategory manager (parent/child tree, icon image, sort order, visibility). |
| `/admin/brands` | `brands:read` | Brand CRUD, logo upload, featured status, slug management. |
| `/admin/orders` | `orders:read` | Order queue, status transitions (`PENDING` → `CONFIRMED` → `PACKED` → `SHIPPED` → `DELIVERED` / `CANCELLED`), invoice print, payment/tracking updates. |
| `/admin/customers` | `customers:read` | Customer directory, lifetime spend, order history drawer, account status toggle. |
| `/admin/inventory` | `inventory:read` | Variant-level stock ledger, low-stock threshold alerts, manual stock adjustments with audit reason. |
| `/admin/coupons` | `coupons:read` | Promo code builder (% or fixed ৳, min spend, max discount, usage limits, validity dates). |
| `/admin/banners` | `cms:read` | Hero & promotional banner manager (desktop/mobile images, link target, schedule, sort order). |
| `/admin/pages` | `cms:read` | CMS rich-text page editor for `about`, `privacy-policy`, `terms`, `faq`, etc. |
| `/admin/menus` | `cms:read` | Dynamic navigation menu builder (`header`, `footer_quick`, `footer_useful`, `mobile_drawer`). |
| `/admin/reviews` | `reviews:read` | Customer review moderation queue (approve, reject, reply, verified-purchase badge). |
| `/admin/payments` | `payments:read` | Payment transaction logs, bKash/gateway verification status, COD settlement tracking, refund records. |
| `/admin/shipping` | `shipping:read` | Shipping zone & fee configuration (Inside Dhaka ৳80, Outside Dhaka ৳150, free-shipping threshold rules). |
| `/admin/reports` | `reports:read` | Sales by date/category/brand, discount impact, conversion & stock valuation exports (CSV). |
| `/admin/users` | `users:read` | Staff/admin user management, role assignment, active/suspended status, password reset. |
| `/admin/roles` | `roles:read` | RBAC Role & Permission matrix editor (`Super Admin`, `Store Manager`, `Order Operator`, `Catalog Editor`, `Support Agent`, custom roles). |
| `/admin/settings` | `settings:read` | Store identity, contact info, theme colors, announcement bar toggle, flash-deal timers, SEO defaults, email/payment config flags. |

---

## 5. Component Relationships & UI Composition

```text
RootLayout (Fonts, CSS Tokens, ToastProvider)
├── (storefront)/layout.tsx (CartProvider + AuthProvider)
│   ├── AnnouncementBar (optional via StoreSetting)
│   ├── StorefrontHeader
│   │   ├── BrandLogo
│   │   ├── LiveSearchBar ──► SearchAutocompleteDropdown
│   │   ├── HeaderActions (CartBadgeButton, Account/LoginLink)
│   │   └── PrimaryNavMenu (DB-driven from MenuItem)
│   ├── <main> (Page Content)
│   │   ├── HomePage: HeroCarousel + CategoryGrid + TagProductSection(CountdownTimer, ProductCard[])
│   │   ├── CatalogPage: FilterSidebar(CategoryTree, BrandChecklist, PriceRange) + SortBar + ProductGrid + Pagination
│   │   ├── ProductDetailPage: PdpGallery + VariantSelector(SizePills, ColorSwatches) + QtyStepper + ActionButtons + ProductTabs + RelatedProductsSidebar
│   │   ├── CartPage: CartItemTable + OrderSummaryCard + CrossSellGrid
│   │   └── CheckoutPage: DeliveryAddressForm + ShippingZoneSelector + PaymentMethodSelector + CheckoutItemsList + CouponBox
│   ├── StorefrontFooter (DB-driven columns + Contact + Social)
│   ├── FloatingSupportWidget (WhatsApp / Contact)
│   └── MobileBottomNav (Home, CategoriesDrawerTrigger, Chat, Account)
│
└── admin/
    ├── login/page.tsx (Standalone AdminAuthCard)
    └── (dashboard)/layout.tsx (AdminAuthGuard + PermissionProvider)
        ├── AdminSidebar (Filtered strictly by user's RBAC permissions)
        ├── AdminTopbar
        │   ├── SidebarToggle (Mobile/Collapsed)
        │   ├── GlobalAdminSearch (Command palette for Orders/Products/Customers)
        │   ├── NotificationBell (Low stock, New orders, Pending reviews)
        │   └── AdminProfileDropdown (Role badge, Storefront link, Sign out)
        └── <main> (Admin Workspace: PageHeader, StatsRow, DataTable, FormDrawer/Modal)
```

### Shared Reusable UI Primitives (`src/components/ui/`)
Both Storefront and Admin share low-level accessible primitives (`Button`, `Input`, `Select`, `Textarea`, `Checkbox`, `RadioCard`, `Badge`, `Modal`, `Drawer`, `Tabs`, `Skeleton`, `Pagination`, `Toast`), styled via design tokens so visual consistency is maintained while keeping domain components cleanly separated.

---

## 6. Core Data Flows

### 6.1 Hybrid Cart & Checkout Flow
1. **Guest Browsing**: Adding an item on `ProductCard` or `ProductDetailPage` updates React `CartContext` immediately and persists `{ productId, variantId, quantity }` to `localStorage` + calls `/api/cart` (backed by an `HttpOnly` `cart_session_id` cookie) so server-side cart items exist in PostgreSQL (`Cart` + `CartItem`) even for guests.
2. **Login Merge**: On customer `/login`, `cart.service.mergeGuestCart(sessionToken, userId)` atomically merges guest `CartItem` rows into the authenticated user's cart, clamping quantities to available `stockQty`.
3. **Checkout Quote & Validation**: As the customer selects Inside/Outside Dhaka or applies a coupon code on `/checkout`, the client calls `POST /api/checkout/quote` to compute authoritative `subtotal`, `discountAmount`, `couponDiscount`, `shippingFee`, and `totalAmount`.
4. **Order Placement (`POST /api/checkout/place-order`)**:
   - Opens a PostgreSQL `prisma.$transaction`:
     1. Re-validates all cart items, variant prices, active status, and `stockQty` with row-level safety (`UPDATE product_variants SET stock_qty = stock_qty - $qty WHERE id = $id AND stock_qty >= $qty`).
     2. Re-validates coupon eligibility and increments `Coupon.usedCount`.
     3. Creates `Order`, `OrderItem[]` (snapshotting product title, variant label, SKU, unit price), `OrderStatusHistory` (`PENDING`), and `PaymentTransaction` (`INITIATED` or `COD_PENDING`).
     4. Writes `InventoryMovement` (`SALE_DEDUCTION`).
     5. Clears the user's/session's active `Cart`.
   - **If COD**: Returns `orderNumber` and redirects to `/order-success/[orderNumber]`, triggering async confirmation email.
   - **If bKash**: Calls `PaymentGateway.initiate()` to obtain `bkashURL`, returns redirect URL; upon callback (`/api/payments/bkash/callback`), executes payment verification with bKash API, updates `PaymentTransaction` (`PAID`) and `Order.paymentStatus` (`PAID`), and redirects to `/order-success/[orderNumber]`.

### 6.2 Image Upload Flow (Cloudinary / S3-Compatible)
1. Admin selects images in `ImageUploader` on `/admin/products`, `/admin/categories`, `/admin/brands`, or `/admin/banners`.
2. Client requests a short-lived signed upload signature / presigned PUT URL from `POST /api/admin/media/sign` (requires `products:write` or `cms:write`).
3. Browser uploads directly to Cloudinary or S3 (zero large binary buffering through Next.js server).
4. Provider returns secure `url` and `publicId`/`key`, which the Admin form saves into `ProductImage` / `Banner` / `Category`.

### 6.3 Admin RBAC & Audit Trail Flow
1. Staff logs in at `/admin/login` → `POST /api/auth/admin/login` verifies password hash, confirms `user.type === 'STAFF'` and active status, loads `Role` + `Permission[]`, and sets an `HttpOnly` `admin_session` cookie containing a signed session ID backed by `UserSession`.
2. `middleware.ts` checks cookie presence on `/admin/*` (except `/admin/login`) and redirects unauthenticated requests to `/admin/login`.
3. `src/app/admin/(dashboard)/layout.tsx` (Node runtime) calls `getCurrentAdminSession()` against PostgreSQL, resolving live permissions and passing the **filtered navigation tree** to `AdminSidebar`.
4. Every `/api/admin/**` route calls `requirePermission('resource:action')` before executing service logic, and mutations record an `AuditLog` entry (`actorId`, `action`, `entityType`, `entityId`, `before`, `after`, `ipAddress`).

---

## 7. Security Boundaries & Controls

| Boundary | Threat Mitigated | Concrete Control |
| :--- | :--- | :--- |
| **Client → Server Checkout** | Price/quantity/shipping tampering | Ignore client-supplied prices/totals; compute everything server-side inside Prisma transaction from DB prices, `ShippingZone`, and `Coupon`. |
| **Customer vs. Admin Auth** | Privilege escalation / session confusion | Separate cookie names (`customer_session` vs. `admin_session`), separate login endpoints, explicit `User.userType` check, and server-side DB session validation. |
| **RBAC Enforcement** | Unauthorized admin access via hidden URLs or direct API calls | UI sidebar hiding is UX only; **every** Admin Server Component and `/api/admin/*` route enforces `requirePermission(...)`. |
| **Database & Input Layer** | SQL injection, malformed payloads | Strict Prisma parameterized queries + Zod schema validation on all query/body inputs. |
| **Rich Text & CMS** | Stored XSS in product descriptions / CMS pages / reviews | Sanitize HTML server-side (e.g., `isomorphic-dompurify` allowlist) before saving and rendering. |
| **Payment Webhooks** | Spoofed payment confirmations | Verify gateway transaction status directly with provider server-to-server (`queryPayment` / `executePayment`) + verify webhook HMAC signatures + idempotency keys. |
| **API Abuse & Brute Force** | Credential stuffing, checkout spam, search scraping | Sliding-window rate limiting (Upstash Redis or PostgreSQL/in-memory fallback in single-node) on `/api/auth/*`, `/api/checkout/*`, and `/api/storefront/contact`. |
| **Browser Security Headers** | Clickjacking, MIME sniffing, CSRF | `SameSite=Lax` + `HttpOnly` + `Secure` cookies, Origin/Referer header check on mutating API routes, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, strict CSP. |

---

## 8. Deployment & Infrastructure Architecture

```text
                    ┌─────────────────────────┐
                    │   Cloudflare / Edge     │
                    │  DNS, TLS, WAF, Caching │
                    └────────────┬────────────┘
                                 │
              ┌──────────────────┴──────────────────┐
              ▼                                     ▼
┌───────────────────────────┐         ┌───────────────────────────┐
│   Next.js App Server      │         │   Cloudinary / S3 + CDN   │
│ (Vercel or Docker Node.js │         │  Product, Category, Brand │
│  behind Nginx/ALB)        │         │  & Banner WebP Assets     │
└──────┬───────────┬────────┘         └───────────────────────────┘
       │           │
       │           ├────────────────────────────────┐
       ▼           ▼                                ▼
┌────────────┐ ┌────────────────┐         ┌──────────────────┐
│ PostgreSQL │ │ Email Provider │         │ Payment Gateways │
│ + PgBouncer│ │ (Resend/SMTP)  │         │ (COD + bKash API)│
└────────────┘ └────────────────┘         └──────────────────┘
```

### Environment & Operational Strategy
- **Compute**: Deployable to **Vercel** (serverless/Node runtime for App Router + Route Handlers) or containerized **Docker (`output: 'standalone'`)** behind Nginx/ALB.
- **Database**: Managed PostgreSQL 16 with connection pooling (PgBouncer / Prisma connection pool limits), automated daily snapshots + point-in-time recovery (PITR), and CI migration step (`prisma migrate deploy`).
- **Environments**: `development` (local PostgreSQL + sandbox bKash + console/Mailpit email) → `staging` (preview DB + staging Cloudinary folder) → `production`.
- **Observability**: Structured JSON request/error logging (`requestId`, `userId`, `route`, `durationMs`), `/api/health` DB connectivity probe, and `AuditLog` retention for all admin actions.
