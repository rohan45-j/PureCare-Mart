# Database Plan & Prisma Schema Architecture

**Database Engine**: PostgreSQL 16+  
**ORM**: Prisma ORM  
**Reference Alignment**: Supports all catalog, variant, tag/countdown, shipping zone, COD/bKash payment, CMS, customer, and RBAC admin requirements from [REFERENCE_ANALYSIS.md](file:///d:/Rohan45/DiaperBazar_Clone/REFERENCE_ANALYSIS.md) and [PROJECT_ARCHITECTURE.md](file:///d:/Rohan45/DiaperBazar_Clone/PROJECT_ARCHITECTURE.md).

---

## 1. Domain Entity-Relationship Overview

```mermaid
erDiagram
    User ||--o{ UserSession : has
    User }o--|| Role : assigned
    Role ||--o{ RolePermission : grants
    Permission ||--o{ RolePermission : linked
    User ||--o{ CustomerAddress : saves
    User ||--o{ WishlistItem : bookmarks
    User ||--o{ Order : places
    User ||--o{ Review : writes

    Category ||--o{ Category : subcategories
    Category ||--o{ Product : categorizes
    Brand ||--o{ Product : manufactures
    Product ||--o{ ProductImage : displays
    Product ||--o{ ProductVariant : has
    Product ||--o{ ProductTagAssignment : tagged
    ProductTag ||--o{ ProductTagAssignment : groups
    Product ||--o{ Review : receives

    Cart ||--o{ CartItem : contains
    ProductVariant ||--o{ CartItem : referenced

    Order ||--o{ OrderItem : contains
    Order ||--o{ OrderStatusHistory : tracks
    Order ||--o{ PaymentTransaction : paid_via
    ShippingZone ||--o{ Order : rates
    Coupon ||--o{ Order : discounts

    ProductVariant ||--o{ InventoryMovement : audits
```

---

## 2. Design Decisions

1. **Product + Variant Architecture**:
   - Every purchasable item has at least one `ProductVariant` (simple products like a 46-pcs diaper pack have a default variant; multi-attribute items like apparel/accessories have `size` + `color` + optional `colorImageUrl` swatch combinations).
   - Cart items, inventory stock, SKU, and order line items always reference `ProductVariant` to prevent split stock tracking between simple and variable products.
2. **Money Precision**:
   - Store monetary amounts in `Decimal(12, 2)` (BDT `৳`) to avoid floating-point rounding drift during coupon percentage calculations and multi-item totals.
3. **Immutable Order Snapshots**:
   - `OrderItem` stores `productTitle`, `variantLabel`, `sku`, `imageUrl`, `unitRegularPrice`, and `unitSalePrice` at purchase time so historical orders and invoices remain accurate even if catalog prices or names change later.
4. **Tag & Countdown Merchandising**:
   - `ProductTag` models homepage sections (`Flash Deals`, `New Arrivals`, `Popular Products`, `Best Sale Products`) with optional `hasCountdown` and `countdownEndsAt` fields so admins can schedule flash-deal timers dynamically.
5. **Independent RBAC + Customer Separation**:
   - `User` has a `userType` (`CUSTOMER` | `STAFF`). Only `STAFF` users carry an administrative `roleId` linked to `Role` and `Permission` records.
   - `UserSession` tracks active tokens for both customer and admin sessions, enabling instant session revocation when a staff account is suspended or permissions change.

---

## 3. Complete Prisma Schema (`prisma/schema.prisma` Blueprint)

### 3.1 Enums

```prisma
enum UserType {
  CUSTOMER
  STAFF
}

enum UserStatus {
  ACTIVE
  SUSPENDED
}

enum OrderStatus {
  PENDING
  CONFIRMED
  PROCESSING
  SHIPPED
  DELIVERED
  CANCELLED
  RETURNED
}

enum PaymentMethod {
  COD
  BKASH
  SSLCOMMERZ
}

enum PaymentStatus {
  UNPAID
  PENDING
  PAID
  FAILED
  REFUNDED
  PARTIALLY_REFUNDED
}

enum DiscountType {
  PERCENTAGE
  FIXED
}

enum InventoryMovementType {
  INITIAL
  RESTOCK
  SALE_DEDUCTION
  ORDER_CANCEL_RETURN
  MANUAL_ADJUSTMENT
}

enum ReviewStatus {
  PENDING
  APPROVED
  REJECTED
}

enum MenuLocation {
  HEADER
  FOOTER_QUICK
  FOOTER_USEFUL
  MOBILE_DRAWER
}
```

### 3.2 Identity, Sessions & RBAC Tables

| Model | Key Columns | Indexes / Constraints |
| :--- | :--- | :--- |
| **`User`** | `id` (cuid), `name`, `email` (nullable unique), `phone` (nullable unique), `passwordHash`, `userType`, `status`, `roleId` (nullable FK → `Role`), `avatarUrl`, `lastLoginAt`, `createdAt`, `updatedAt` | `@@index([userType, status])`, check constraint: at least `email` or `phone` present |
| **`UserSession`** | `id` (cuid), `userId` (FK), `tokenHash` (unique), `scope` (`CUSTOMER` \| `ADMIN`), `ipAddress`, `userAgent`, `expiresAt`, `revokedAt`, `createdAt` | `@@index([userId, scope])`, `@@index([expiresAt])` |
| **`Role`** | `id`, `name` (unique, e.g. `"Super Admin"`), `slug` (unique), `description`, `isSystem` (Boolean), `createdAt`, `updatedAt` | Prevents deleting `isSystem: true` roles |
| **`Permission`** | `id`, `key` (unique, e.g. `"products:write"`), `module` (e.g. `"products"`), `action` (e.g. `"read"`, `"write"`, `"delete"`), `description` | `@@index([module])` |
| **`RolePermission`** | `roleId` (FK), `permissionId` (FK) | `@@id([roleId, permissionId])` |
| **`CustomerAddress`** | `id`, `userId` (FK), `label`, `recipientName`, `phone`, `addressLine`, `city`, `zoneType` (`INSIDE_DHAKA` \| `OUTSIDE_DHAKA`), `isDefault` | `@@index([userId])` |

### 3.3 Catalog, Variants & Inventory Tables

| Model | Key Columns | Indexes / Constraints |
| :--- | :--- | :--- |
| **`Category`** | `id`, `name`, `slug` (unique), `parentId` (self-FK nullable), `iconUrl`, `description`, `sortOrder`, `isActive`, `isFeatured`, `createdAt`, `updatedAt` | `@@index([parentId, sortOrder])`, `@@index([isActive, isFeatured])` |
| **`Brand`** | `id`, `name`, `slug` (unique), `logoUrl`, `description`, `isActive`, `isFeatured`, `sortOrder`, `createdAt`, `updatedAt` | `@@index([isActive, sortOrder])` |
| **`Product`** | `id`, `title`, `slug` (unique), `shortDescription`, `descriptionHtml`, `categoryId` (FK), `brandId` (nullable FK), `baseRegularPrice` (Decimal), `baseSalePrice` (Decimal), `ratingAvg` (Decimal), `reviewCount` (Int), `isActive`, `isFeatured`, `metaTitle`, `metaDescription`, `createdAt`, `updatedAt` | `@@index([categoryId, isActive])`, `@@index([brandId, isActive])`, `@@index([isActive, createdAt])` |
| **`ProductVariant`** | `id`, `productId` (FK), `sku` (unique), `title` (e.g. `"Size M / 46 Pcs"`), `size` (nullable), `colorName` (nullable), `colorHex` (nullable), `colorSwatchUrl` (nullable), `regularPrice` (Decimal), `salePrice` (Decimal), `stockQty` (Int), `lowStockThreshold` (Int, default 5), `isDefault` (Boolean), `isActive` (Boolean) | `@@index([productId, isActive])`, `@@index([stockQty])` |
| **`ProductImage`** | `id`, `productId` (FK), `url`, `publicId`, `altText`, `sortOrder`, `isPrimary` | `@@index([productId, sortOrder])` |
| **`ProductTag`** | `id`, `name`, `slug` (unique), `hasCountdown` (Boolean), `countdownEndsAt` (nullable DateTime), `sortOrder`, `isActive` | Used for `Flash Deals`, `New Arrivals`, `Popular Products`, `Best Sale Products` |
| **`ProductTagAssignment`** | `productId` (FK), `tagId` (FK), `sortOrder` | `@@id([productId, tagId])` |
| **`InventoryMovement`** | `id`, `variantId` (FK), `type` (`InventoryMovementType`), `quantityDelta` (Int), `stockAfter` (Int), `referenceType` (e.g. `"ORDER"`), `referenceId`, `note`, `actorId` (nullable FK → `User`), `createdAt` | `@@index([variantId, createdAt])` |
| **`WishlistItem`** | `id`, `userId` (FK), `productId` (FK), `createdAt` | `@@unique([userId, productId])` |
| **`Review`** | `id`, `productId` (FK), `userId` (nullable FK), `authorName`, `rating` (1–5), `title`, `comment`, `isVerifiedPurchase`, `status` (`ReviewStatus`), `adminReply`, `createdAt`, `updatedAt` | `@@index([productId, status])` |

### 3.4 Cart, Coupons, Shipping & Orders Tables

| Model | Key Columns | Indexes / Constraints |
| :--- | :--- | :--- |
| **`Cart`** | `id`, `userId` (nullable unique FK), `guestToken` (nullable unique), `expiresAt`, `createdAt`, `updatedAt` | `@@index([guestToken])` |
| **`CartItem`** | `id`, `cartId` (FK), `productId` (FK), `variantId` (FK), `quantity` (Int), `selected` (Boolean, default true), `createdAt`, `updatedAt` | `@@unique([cartId, variantId])` |
| **`ShippingZone`** | `id`, `name` (e.g. `"Inside Dhaka City"`), `code` (unique, e.g. `"INSIDE_DHAKA"`), `fee` (Decimal), `freeShippingMin` (nullable Decimal), `estimatedDays`, `isDefault`, `isActive`, `sortOrder` | Supports `৳80` Inside Dhaka & `৳150` Outside Dhaka |
| **`Coupon`** | `id`, `code` (unique, uppercase), `description`, `discountType` (`PERCENTAGE` \| `FIXED`), `discountValue` (Decimal), `minOrderAmount` (nullable Decimal), `maxDiscountAmount` (nullable Decimal), `usageLimit` (nullable Int), `usedCount` (Int, default 0), `perUserLimit` (nullable Int), `startsAt`, `endsAt`, `isActive`, `createdAt` | `@@index([code, isActive])` |
| **`Order`** | `id`, `orderNumber` (unique, e.g. `"DB-20261209-0001"`), `userId` (nullable FK), `customerName`, `customerPhone`, `customerEmail` (nullable), `shippingAddress`, `shippingZoneId` (FK), `shippingZoneName`, `subtotal` (Decimal), `productDiscount` (Decimal), `couponCode` (nullable), `couponDiscount` (Decimal), `shippingFee` (Decimal), `totalAmount` (Decimal), `paymentMethod` (`PaymentMethod`), `paymentStatus` (`PaymentStatus`), `orderStatus` (`OrderStatus`), `customerNote`, `adminNote`, `trackingNumber`, `createdAt`, `updatedAt` | `@@index([userId, createdAt])`, `@@index([orderStatus, createdAt])`, `@@index([customerPhone])` |
| **`OrderItem`** | `id`, `orderId` (FK), `productId` (FK), `variantId` (FK), `productTitle`, `variantLabel`, `sku`, `imageUrl`, `unitRegularPrice` (Decimal), `unitSalePrice` (Decimal), `quantity` (Int), `lineTotal` (Decimal) | `@@index([orderId])` |
| **`OrderStatusHistory`** | `id`, `orderId` (FK), `fromStatus` (nullable), `toStatus`, `note`, `changedById` (nullable FK → `User`), `createdAt` | `@@index([orderId, createdAt])` |
| **`PaymentTransaction`** | `id`, `orderId` (FK), `provider` (`PaymentMethod`), `providerTrxId` (nullable unique), `providerPaymentId` (nullable), `idempotencyKey` (unique), `amount` (Decimal), `currency` (default `"BDT"`), `status` (`PaymentStatus`), `rawPayload` (Json), `verifiedAt` (nullable), `createdAt`, `updatedAt` | `@@index([orderId])`, `@@index([status, createdAt])` |

### 3.5 CMS, Navigation, Settings & Audit Tables

| Model | Key Columns | Purpose |
| :--- | :--- | :--- |
| **`Banner`** | `id`, `title`, `subtitle`, `desktopImageUrl`, `mobileImageUrl`, `targetUrl`, `placement` (`HERO` \| `PROMO`), `sortOrder`, `startsAt`, `endsAt`, `isActive` | Powers hero carousel & promo banners |
| **`CmsPage`** | `id`, `title`, `slug` (unique), `contentHtml`, `metaTitle`, `metaDescription`, `isPublished`, `updatedById` (nullable FK), `createdAt`, `updatedAt` | Powers `/about`, `/privacy-policy`, `/terms`, `/faq`, etc. |
| **`MenuItem`** | `id`, `location` (`MenuLocation`), `label`, `href`, `parentId` (self-FK nullable), `sortOrder`, `openInNewTab`, `isActive` | Powers Header Nav, Footer Quick/Useful Links, Mobile Drawer |
| **`ContactInquiry`** | `id`, `name`, `email`, `phone`, `subject`, `message`, `status` (`NEW` \| `IN_PROGRESS` \| `RESOLVED`), `createdAt` | Stores `/contact` submissions |
| **`StoreSetting`** | `id` (singleton `"default"`), `storeName`, `tagline`, `logoUrl`, `faviconUrl`, `supportEmail`, `supportPhone`, `whatsappNumber`, `address`, `currencyCode`, `currencySymbol`, `primaryColor`, `secondaryColor`, `announcementText`, `announcementActive`, `seoTitle`, `seoDescription`, `socialLinks` (Json), `paymentConfig` (Json), `updatedAt` | Central storefront branding & configuration |
| **`AuditLog`** | `id`, `actorId` (nullable FK → `User`), `actorEmail`, `action` (e.g. `"ORDER_STATUS_UPDATED"`), `entityType`, `entityId`, `beforeData` (Json), `afterData` (Json), `ipAddress`, `createdAt` | Immutable admin compliance & debugging trail (`@@index([entityType, entityId])`, `@@index([createdAt])`) |
| **`Notification`** | `id`, `recipientRoleId` (nullable FK), `type` (`NEW_ORDER` \| `LOW_STOCK` \| `NEW_REVIEW` \| `CONTACT`), `title`, `message`, `targetUrl`, `isRead` (Boolean), `createdAt` | Powers the Admin Topbar Notification Bell |

---

## 4. Indexing, Performance & Integrity Rules

1. **Full-Text / Search Indexing**:
   - Add PostgreSQL `GIN` trigram index (`pg_trgm`) via raw migration SQL on `Product.title`, `Brand.name`, and `Category.name` for fast partial autocomplete matching in `/api/storefront/search`.
2. **Concurrency-Safe Inventory Deduction**:
   - Never perform read-then-write stock decrement outside an atomic conditional update. Use:
     ```sql
     UPDATE "ProductVariant"
     SET "stockQty" = "stockQty" - $1
     WHERE "id" = $2 AND "stockQty" >= $1;
     ```
   - If `affectedRows === 0`, abort the Prisma transaction and return `409 Conflict (INSUFFICIENT_STOCK)`.
3. **Database Seeding (`prisma/seed.ts`)**:
   - Seeds default `Permission` keys across all admin modules, `Super Admin` + `Store Manager` + `Order Operator` + `Catalog Editor` roles, default `ShippingZone` rows (`Inside Dhaka City` ৳80, `Outside Dhaka City` ৳150), default `StoreSetting`, `MenuItem` trees, initial `ProductTag` sections (`Flash Deals`, `New Arrivals`, `Popular Products`, `Best Sale Products`), and initial admin user from env variables.
