# Admin Panel & RBAC Feature Specification

**Isolation Rule**: The Admin Dashboard (`src/app/admin/**`) is completely independent from the Customer Storefront (`src/app/(storefront)/**`), with its own layout, theme shell, authentication flow (`/admin/login`), and permission guard layer.  
**Related Specs**: [PROJECT_ARCHITECTURE.md](file:///d:/Rohan45/DiaperBazar_Clone/PROJECT_ARCHITECTURE.md) | [DATABASE_PLAN.md](file:///d:/Rohan45/DiaperBazar_Clone/DATABASE_PLAN.md) | [API_PLAN.md](file:///d:/Rohan45/DiaperBazar_Clone/API_PLAN.md)

---

## 1. Independent Admin Layout & Shell Architecture

### 1.1 Shell Structure (`src/app/admin/(dashboard)/layout.tsx`)
- **Zero Storefront Leakage**: Does not render the storefront header, search hints, promotional banners, mobile bottom nav, or storefront footer.
- **Desktop Layout (`>= 1024px`)**:
  - Fixed left **Sidebar** (`260px` expanded / `72px` collapsed rail toggle).
  - Sticky **Top Navigation Bar** (`64px` height) spanning the main content column.
  - Scrollable **Workspace Canvas** (`#F8FAFC` slate surface with white bordered cards).
- **Tablet & Mobile Layout (`< 1024px`)**:
  - Sidebar converts into a slide-over drawer triggered from the topbar hamburger icon.
  - Data tables adapt with horizontal scroll wrappers + responsive summary cards on narrow viewports (`375px`).

### 1.2 Top Navigation Bar Components
1. **Sidebar Collapse / Drawer Trigger**: Toggles compact icon rail on desktop or slide-over drawer on mobile/tablet.
2. **Global Quick Search (`Cmd/Ctrl + K`)**: Searches across Orders (order number, phone), Products (title, SKU), and Customers (name, phone, email). Results are filtered strictly by the current staff member's RBAC permissions.
3. **Notification Bell Dropdown**: Real-time unread count badge + grouped alert feed:
   - New orders (`PENDING`)
   - Low-stock warnings (`stockQty <= lowStockThreshold`)
   - Pending customer product reviews
   - New `/contact` support inquiries
   - Includes `"Mark all as read"` and click-through deep links.
4. **Profile Dropdown**: Displays staff avatar, name, role badge (e.g., `Super Admin`), links to change password / account preferences, `"View Storefront"` (opens `/` in new tab), and `"Sign Out"` (`POST /api/auth/admin/logout`).

---

## 2. Role-Based Access Control (RBAC) & Menu Visibility

### 2.1 Permission Key Catalog
Every admin route and API action maps to an explicit `module:action` permission key:

| Module | Permission Keys |
| :--- | :--- |
| **Dashboard & Reports** | `analytics:read`, `reports:read` |
| **Catalog** | `products:read`, `products:write`, `products:delete`, `categories:read`, `categories:write`, `categories:delete`, `brands:read`, `brands:write`, `brands:delete` |
| **Inventory** | `inventory:read`, `inventory:write` |
| **Sales & Fulfillment** | `orders:read`, `orders:write`, `customers:read`, `customers:write`, `coupons:read`, `coupons:write`, `coupons:delete`, `payments:read`, `payments:write`, `shipping:read`, `shipping:write` |
| **Engagement & CMS** | `reviews:read`, `reviews:write`, `reviews:delete`, `cms:read`, `cms:write` |
| **Access & System** | `users:read`, `users:write`, `roles:read`, `roles:write`, `settings:read`, `settings:write` |

### 2.2 Default Seeded Roles
1. **Super Admin (`isSystem: true`)**: Full access (`*`) across all modules, including `/admin/users`, `/admin/roles`, and `/admin/settings`.
2. **Store Manager**: Full access to catalog, orders, inventory, coupons, customers, shipping, payments, CMS, reviews, and reports; read-only or restricted on `roles`/`users`.
3. **Order Operator**: `analytics:read`, `orders:read/write`, `customers:read`, `inventory:read`, `shipping:read`, `payments:read`.
4. **Catalog & Content Editor**: `products:*`, `categories:*`, `brands:*`, `inventory:read/write`, `cms:*`, `reviews:read/write`.
5. **Support Agent**: `orders:read`, `customers:read`, `reviews:read/write`, `cms:read`.

### 2.3 Role-Based Menu Visibility & Enforcement
- **Sidebar Filtering**: The Server Component `layout.tsx` filters sidebar groups and menu items against `session.permissions` **before** passing navigation config to `AdminSidebar` (so unauthorized links never render in the DOM).
- **Direct URL Protection**: Navigating directly to a forbidden route (e.g., an Order Operator visiting `/admin/roles`) fails the page-level `requirePagePermission()` check and renders an explicit `403 Access Denied` screen.
- **API Enforcement**: Every `/api/admin/**` route independently executes `requireAdminPermission()`.

---

## 3. Sidebar Navigation & Complete Route Capabilities

### Group 1: Overview
- **`/admin` — Dashboard Analytics** (`analytics:read`)
  - **KPI Cards**: Gross Revenue (BDT ৳), Total Orders, Average Order Value, Active Customers, Low-Stock SKU Alerts (with % delta vs. previous period).
  - **Charts**: Revenue & Order Volume trend chart (7d / 30d / 90d), Order Status breakdown donut/bar, Top Selling Categories & Products.
  - **Action Lists**: Recent Orders table (quick status badge + view action) and Low-Stock Restock Watchlist.

### Group 2: Catalog & Inventory
- **`/admin/products` — Product Management** (`products:read/write/delete`)
  - Searchable, filterable table (by category, brand, tag, active status, stock status).
  - Create/Edit Product form with: title, auto-slug, category & brand selectors, rich-text description (sanitized HTML), SEO meta tags, multi-image uploader with drag-to-reorder & primary image selection, tag checkboxes (`Flash Deals`, `New Arrivals`, `Popular Products`, `Best Sale Products`), and **Variant Matrix Builder** (SKU, size, color name + color swatch image/hex, regular price, sale price, stock qty, low-stock threshold).
- **`/admin/categories` — Categories & Subcategories** (`categories:read/write/delete`)
  - Hierarchical tree view supporting root categories (e.g., `Baby Diaper`) and nested subcategories (`Baby Pant System`, `Baby Belt System`), icon upload, sort order, featured toggle, and active toggle.
- **`/admin/brands` — Brand Directory** (`brands:read/write/delete`)
  - Brand CRUD with logo upload, slug, featured status, and product count column.
- **`/admin/inventory` — Stock & Ledger** (`inventory:read/write`)
  - Variant-level inventory table filtered by `All`, `Low Stock`, and `Out of Stock`.
  - Inline stock adjustment modal (`+ Restock` / `- Damage/Correction`) requiring a note, logging an immutable `InventoryMovement` entry, plus viewable movement history log.

### Group 3: Sales & Operations
- **`/admin/orders` — Order Management** (`orders:read/write`)
  - Tabbed status filters (`All`, `Pending`, `Confirmed`, `Processing`, `Shipped`, `Delivered`, `Cancelled`, `Returned`), search by order # or customer phone, date range filter.
  - Order Detail Drawer/View: customer contact & delivery address, Inside/Outside Dhaka zone, itemized product/variant snapshot, pricing breakdown, payment transaction status, tracking number editor, printable invoice view, internal admin notes, and validated **Order Status Transition** controls with automatic stock restoration on cancellation.
- **`/admin/customers` — Customer Directory** (`customers:read/write`)
  - Searchable customer list showing phone/email, total orders, lifetime spend (BDT ৳), last order date, and account status (`ACTIVE` / `SUSPENDED`).
  - Customer profile drawer showing saved addresses and order history.
- **`/admin/coupons` — Coupons & Promotions** (`coupons:read/write/delete`)
  - Create/edit promo codes (`PERCENTAGE` or `FIXED` ৳), minimum order threshold, max discount cap, total & per-user usage limits, start/end schedule, and active toggle.
- **`/admin/payments` — Payment Transactions** (`payments:read/write`)
  - Ledger of `COD`, `bKash`, and future gateway transactions (`orderNumber`, `providerTrxId`, `amount`, `status`, `verifiedAt`, raw gateway response viewer).
  - Supports manual COD collection confirmation (`PAID`) upon delivery settlement and refund status recording.
- **`/admin/shipping` — Shipping Zones & Rates** (`shipping:read/write`)
  - Manage delivery zones (`Inside Dhaka City` ৳80, `Outside Dhaka City` ৳150, etc.), estimated delivery windows, optional free-shipping threshold, default zone flag, and active status.

### Group 4: Storefront & Content
- **`/admin/banners` — Hero & Promo Banners** (`cms:read/write`)
  - Manage homepage carousel slides and promotional banners with separate desktop & mobile image uploads, link target URL, scheduling window (`startsAt` / `endsAt`), sort order, and active toggle.
- **`/admin/pages` — CMS Pages** (`cms:read/write`)
  - Manage static/legal pages (`/about`, `/privacy-policy`, `/terms`, `/faq`, etc.) with sanitized rich-text editor, SEO title/description, and publish toggle.
- **`/admin/menus` — Navigation Menus** (`cms:read/write`)
  - Manage link trees per location (`HEADER`, `FOOTER_QUICK`, `FOOTER_USEFUL`, `MOBILE_DRAWER`) with label, URL, parent item, new-tab toggle, and sort ordering.
- **`/admin/reviews` — Review Moderation** (`reviews:read/write/delete`)
  - Filterable by `PENDING`, `APPROVED`, `REJECTED` and star rating. One-click approve/reject, verified-purchase badge display, and official store admin reply box.

### Group 5: Analytics & Administration
- **`/admin/reports` — Business Reports** (`reports:read`)
  - Date-range reports for Sales Summary, Category/Brand Performance, Coupon Discount Impact, Payment Method Split (COD vs. bKash), and Inventory Valuation, with **CSV Export**.
- **`/admin/users` — Staff Users** (`users:read/write`)
  - Create/edit staff accounts (`STAFF`), assign `Role`, toggle `ACTIVE` / `SUSPENDED` (immediately revoking active `UserSession`s), and trigger password reset.
- **`/admin/roles` — Roles & Permissions** (`roles:read/write`)
  - Create custom roles and configure module checkboxes (`Read`, `Write`, `Delete`) via an interactive `RolePermissionMatrix` (protects system `Super Admin` role from accidental lockout).
- **`/admin/settings` — Store Settings & Login (`/admin/login`)** (`settings:read/write`)
  - Brand settings (Store Name, Logo, Favicon, Primary `#F05C4F` & Secondary `#128C7E` theme tokens), Support Contact (`email`, `phone`, `WhatsApp`, `address`), Announcement Bar text & toggle, Flash Deal countdown configuration, SEO defaults, Social Links, and Payment Gateway / Email configuration status.
  - **`/admin/login`**: Isolated dark/slate minimal auth card with email + password inputs, error feedback, rate-limit protection, and redirect to `/admin` (or original `callbackUrl`).
