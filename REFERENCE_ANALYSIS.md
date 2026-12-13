# Reference Website Analysis: DiaperBazar

- **Reference URL**: https://www.diaperbazar.com/
- **Analysis Date**: 2026-12-09
- **Inspected Viewports**: Desktop (`1440×900`), Tablet (`768×1024`), Mobile (`375×812`)
- **Platform Observed**: Saleecom SaaS E-commerce (`Theme Saleecom` v30.57), Angular client-side rendered SPA (`isSsr: false`, Angular Material/MDC tokens), nginx `1.24.0` + Cloudflare CDN (`cdn.saleecom.com`, `api-client.saleecom.com`), WebP images.
- **Currency & Locale**: Bangladeshi Taka (`BDT` / `৳`), mixed English and Bengali (`orderLanguage: "bn"`) storefront UI.

> **Important Asset & Branding Note**: All proprietary DiaperBazar logos, promotional banner artwork, and copyrighted product photography observed on the reference site are documented for structural and visual reference only. The upcoming implementation must use an original brand identity and original or properly licensed assets.

---

## 1. Site Health & Active Configuration

- **Page Load**: Homepage and inspected inner routes loaded with `200 OK` and zero console errors.
- **Deferred Rendering**: Below-the-fold homepage product sections hydrate lazily as the user scrolls (Angular `@defer` viewport triggers showing skeleton loading placeholders until in view).
- **Active Theme Layout Flags** (observed in `shop-settings.json` runtime config):
  - `headerViews`: `"Header 2"`
  - `showcaseViews`: `"Showcase 2"`
  - `categoryViews`: `"Category 1"`
  - `brandViews`: `"None"`
  - `productViews`: `"Tag"`
  - `productCardViews`: `"Product Card 1"`
  - `bottomNavViews`: `"Bottom Nav 5"`
  - `footerViews`: `"Footer 1"`
  - `checkout`: `"Checkout 2"` (`checkoutType: "easyCheckout"`, `isLoginRequire: false`)
  - `isShowNewsSlider`: `false` (`headerNews: ""`)

---

## 2. Design System & Visual Tokens

### 2.1 Color Palette

| Role | CSS Token / Observed Usage | Value |
| :--- | :--- | :--- |
| **Primary Brand / Accent** | `--shop-color-primary`, `--shop-color-tertiary`, search border, sale price, `"কার্ট"` / `"যোগ করুন"` / `"চেকআউট"` / `"অর্ডার নিশ্চিত করুন"` buttons, countdown timer boxes, chat FAB, active mobile bottom-nav tab, selected delivery radio | `#F05C4F` (`rgb(240, 92, 79)`) |
| **Secondary Brand** | `--shop-color-secondary`, `"অর্ডার করুন"` (Buy Now) buttons, card `-XX% OFF` badges, wishlist heart icon, selected COD payment card border/checkmark | `#128C7E` (`rgb(18, 140, 126)`) |
| **Header Background** | `--header-bg` | `#FFFFFF` |
| **Header Text / Hover** | `--header-text` / `--header-text-hover` | `#222222` / `#555555` |
| **Page / Card Surface** | Desktop page & card background (Mobile uses a soft light-gray outer canvas behind white cards) | `#FFFFFF` |
| **Footer Background** | `--footer-bg-color` | `#D3D1D136` (semi-transparent light gray) |
| **Footer Text / Hover** | `--footer-text-color` / `--footer-hover-color` | `#333333` / `#3FA64D` |
| **Heading / Primary Text** | Product card title, PDP `h2.title`, section `h2` | `#000000` (cards), `#333333` (PDP/footer), `#424242` (section `h2`) |
| **Muted / Strikethrough Text** | Regular price strikethrough, muted review count | `#808080` (`gray`) |
| **Borders** | Header bottom / Category card / Product card | `rgba(0, 0, 0, 0.08)` / `#E0E0E0` / `#EBEBEB` |
| **Active Sidebar Category Tint** | Selected category row in `/products` sidebar | Soft coral tint (`rgba(240, 92, 79, 0.15)`-style) |
| **PDP Discount Badge** | Light mint pill badge on PDP image card | Light mint green fill with `#128C7E` text |

### 2.2 Typography

- **Primary Font Family**: `Satoshi, sans-serif` (weights `300`, `400`, `500`, `700`, `900`), paired with `Material Icons` for UI icons. *(Note: unstyled `<button>` and `<input>` elements fall back to `Arial` in the reference app; normalizing font inheritance across form controls is recommended).*

| Element | Font Size | Weight | Line Height | Notes |
| :--- | :--- | :--- | :--- | :--- |
| **Section Heading (`h2`)** | `22px` | `500` | `38px` | `#424242` |
| **PDP Product Title (`h2.title`)** | `26px` | `700` | `normal` | `#333333` |
| **Footer Column Title** | `20px` | `600` | `30px` | Letter-spacing `-0.3px`, `#333333` |
| **Header Nav Link** | `16px` | `500` | `24px` | `text-transform: capitalize`, `#222222` |
| **Product Card Title** | `14px` | `700` | ~`19.5px` | 2-line clamp (`height: 39px`), `#000000` |
| **Product Card Sale Price** | `18px` | `700` | `25px` | `#F05C4F` |
| **Product Card Old Price** | `12px` | `500` | `25px` | `line-through`, `#808080` |
| **Card Buy Now Button** | `15px` | `600` | — | White text on `#128C7E` (`height: 38px`) |
| **PDP Primary Action Buttons** | `15px`–`16px` | `700` | — | `height: 50px` (`যোগ করুন` `16px`, `অর্ডার করুন` `15px`) |
| **Footer Copyright** | `14px` | `400` | `22px` | Centered bottom bar |
| **Header Auth Sublabel** | `12px` | `700` | — | `"Login / SignUp"` |

### 2.3 Dimensions, Spacing, Borders & Shadows

- **Desktop Content Max Width**: `~1340px` within a `1440px` viewport.
- **Desktop Header Height**: `150.69px` total (fixed at `top: 0; left: 0; width: 100%; z-index: 999`).
- **Desktop Search Input**: `613.06px × 39.99px`, `1px solid #F05C4F`, `4px` radius.
- **Logo Dimensions**: Max `180px × 50px` (`object-fit: contain`).
- **Hero Banner Dimensions**: `1339.99px × 344.99px` (`object-fit: cover`, `border-radius: 0` on desktop; rounded corners on mobile).
- **Category Card (Desktop)**: `154.19px × 142.45px`, `1px solid #E0E0E0`, `border-radius: 10px`, `box-shadow: none`.
- **Product Card (Desktop)**: `255.69px × 391.61px`, `1px solid #EBEBEB`, `border-radius: 15px`, `box-shadow: none`.
- **Discount Badge on Card**: `border-radius: 15px 0 20px 0`.
- **Buttons**:
  - Card `"কার্ট"` button: `height: 32.95px`
  - Card `"অর্ডার করুন"` (`.buy-now-btn`): `height: 38px`, `border-radius: 4px`, `box-shadow: 0 2px 8px rgba(0, 0, 0, 0.07)`
  - PDP buttons: `height: 50px`, `border-radius: 5px`
- **Grid Columns**:
  - Desktop Categories: `6` columns
  - Desktop Homepage Product Sections: `5` columns
  - Desktop Category / Search Listing Grid: `4` columns (beside left filter sidebar)
  - Desktop Cart `"You May Like"`: `5` columns
  - Mobile Categories & Products: `2` columns

---

## 3. Homepage Top-to-Bottom Breakdown (Desktop)

1. **Announcement Bar**: **Absent** (`isShowNewsSlider: false`, `headerNews: ""`).
2. **Fixed Two-Row Header (`Header 2`)**:
   - **Top Row**: Left brand logo; centered search bar (`1px` `#F05C4F` border, animated typing placeholder cycling through `"Baby Diaper, Baby Wips, বেবি ডায়াপার, Baby Foods"` / `"Search products.."`, coral search icon button on right, live autocomplete dropdown on input); right utility group with shopping cart icon + coral circular item counter badge (`0`/`1`) linking to `/cart`, and `"Login / SignUp"` link to `/login`.
   - **Bottom Row**: Left-aligned horizontal navigation links — `Home` (`/`), `Products` (`/products`), `Track Order` (`/order-tracking`), `Wishlist` (`/my-wishlist`). **No hover dropdown or mega-menu** opens on `Products`.
3. **Hero Banner Carousel (`Showcase 2`)**:
   - Full-container-width slide carousel (`2` active slides, `1240×426` WebP promotional graphics). No separate HTML text overlay or HTML CTA button — headlines and `"SHOP NOW"` visuals are baked into the slide images.
4. **Categories Section (`Category 1`)**:
   - Section header: `"Categories"` (`h2`) on the left, `"View All >"` link (`/product-categories`) on the right.
   - 6-column horizontal card row:
     1. `Baby formula Milk`
     2. `Baby Diaper`
     3. `Baby Wips`
     4. `Adult Diapr`
     5. `Baby Care`
     6. `Ladies Hub`
5. **Tag-Based Product Sections (`productViews: "Tag"`, `Product Card 1`)**:
   - Note: Promotional banners, standalone brand strips, and popups return empty/`null` on the reference site; the homepage body consists of 4 product tag sections, each displaying a 5-column product grid and `"View All >"` link:
     1. **Flash Deals** — with inline countdown timer boxes (`Hours`, `Mins`, `Sec`) outlined in `#F05C4F`.
     2. **New Arraival** *(exact spelling on reference site)* — with countdown timer boxes.
     3. **Popular products** — with countdown timer boxes.
     4. **Best Sale Products** — no countdown timer.
6. **Floating Chat Button**:
   - Fixed bottom-right circular `#F05C4F` floating action button with white chat icon.
7. **Footer (`Footer 1`)**:
   - 4-column layout over `#D3D1D136` background:
     - **Column 1 (Brand)**: Logo, short description (`"A Best Online shop in Bangladesh, All the product are available online."`), 4 circular outline social buttons (Facebook, Instagram, YouTube, WhatsApp).
     - **Column 2 (`Contact Us`)**: Email (`support@diaperbazar.com`), phone (`+8801633448877`), address (`Khilgown,Dhaka, Bangldesh`).
     - **Column 3 (`Quick Links`)**: `Return & Refund Policy`, `Privacy Policy`, `Terms and Conditions`, `About us`.
     - **Column 4 (`Useful Links`)**: `Why Shop Online with Us`, `Online Payment Methods`, `After Sales Support`, `FAQ`.
   - **Bottom Copyright Strip**: Separated by a top hairline border; centered `"Copyright © 2025 www.diaperbazar.com"` and `"Powered by DiaperBazar"`. No newsletter signup form or payment gateway icons in the footer.

---

## 4. Component & Inner Page Analysis

### 4.1 Product Card (`Product Card 1`)
- **Top-left**: Discount percentage badge (e.g. `-46% OFF`) in `#128C7E` with white text (`border-radius: 15px 0 20px 0`).
- **Top-right**: Wishlist heart icon button (`#128C7E` outline).
- **Center**: Square/contained product image (`w=750` WebP).
- **Title**: 2-line clamped bold title (`14px`, `#000000`).
- **Rating**: 5 outline stars + review count `(0)`.
- **Price & Quick Add Row**: Sale price (`৳ X`, `#F05C4F`, `18px` bold) + regular strikethrough price (`৳ Y`, `gray`, `12px`) on left; inline `#F05C4F` `"কার্ট"` (Add to Cart) button with cart icon on right.
- **Bottom Primary CTA**: Full-width `#128C7E` button `"অর্ডার করুন"` (Order Now — adds item and proceeds to checkout/order flow), or disabled light-gray button `"স্টক শেষ"` when out of stock.

### 4.2 Search & Live Autocomplete
- **Live Dropdown**: Typing in the header search bar triggers an immediate floating results dropdown showing product thumbnail, title, category subtitle, sale price (`#F05C4F`), and strikethrough regular price.
- **Results Page (`/products?searchQuery=<term>`)**: Renders the same 2-column layout (left category/brand sidebar + 4-column product grid + `"LOAD MORE"` button).

### 4.3 Category / Collection Page (`/products?categories=...`)
- **Left Sidebar**:
  - `"Categories"` accordion card with `#F05C4F` header. Expanding/selecting `Baby Diaper` reveals subcategories (`Baby Pant system`, `Baby Belt System`).
  - `"Clear All Filters"` button.
  - `"Brands"` filter list (33 brands configured in catalog).
- **Main Content**: 4-column product grid + `"LOAD MORE"` pagination button.
- **Observed UX Gaps on Reference**: No breadcrumb navigation, no total result count indicator, and no sort dropdown (e.g., Price Low-to-High, Newest, Best Selling).

### 4.4 Product Detail Page (`/<slug>` / `/product-details/<slug>`)
- **Desktop 3-Column Layout**:
  - **Left Column (Media)**: Main `800×800` product image in rounded bordered card, light mint `-XX% OFF` badge top-left, wishlist heart top-right, and horizontal thumbnail strip with `❮` / `❯` navigation arrows for multi-image products.
  - **Center Column (Purchase Panel)**: Title (`26px`), 5-star rating + `(0 reviews)`, sale price (`#F05C4F`), `"৳ X Off"` saving label, strikethrough regular price, variation selectors when applicable:
    - Size selector (`সাইজ নির্ধারণ করুন:`, e.g., `30 ✓`, `32`, `34`, `36`, `38`, `40`, `42`)
    - Color selector with image swatches (`কালার:`, e.g., `Blush Pink ✓`, `Ash Gray`, `Mint Green`, `Creamy Skin`, `Midnight Black`)
    - Quantity stepper (`-` `1` `+`), `"যোগ করুন"` (`#F05C4F` Add to Cart), `"অর্ডার করুন"` (`#128C7E` Buy Now), and metadata links (`Category`, `Brand`, `Tags`, `SKU`).
  - **Right Column (Cross-sell)**: `"Related Products"` vertical sidebar card listing related products with thumbnail, title, price, and star rating.
- **Below Fold**: Pill tabs (`Description` | `Reviews(0)`) with `"See More"` expand/collapse toggle for long descriptions, followed by a `"Category"` section.

### 4.5 Cart Page (`/cart`)
- **No Slide-Out Cart Drawer**: Adding to cart updates the header badge count (or navigates to `/cart` / `/checkout`).
- **2-Column Layout**:
  - **Left Table**: Header `"আমার কার্ট"` + `"1 Items"` `#F05C4F` pill badge; table columns `PRODUCT DETAILS`, `QUANTITY`, `PRICE`, `TOTAL` with select-all/item checkboxes, product thumbnail/title/category, `- 1 +` quantity stepper, and `×` remove action.
  - **Right Summary Card (`"অর্ডার সারাংশ"`)**: Outlined with `1px solid #F05C4F`, displaying `সাব টোটাল`, `ডিসকাউন্ট`, `সর্বমোট`, and full-width `"চেকআউট"` (`#F05C4F`) button. *(No free-shipping progress bar or coupon box on `/cart` itself).*
- **Below Cart**: `"You May Like"` 5-column product recommendation grid.

### 4.6 Checkout Page (`/checkout`)
- **Single-Page Easy Checkout (`Checkout 2`, guest checkout enabled)**:
  - **Left Column**:
    - `"ডেলিভারির ঠিকানা"` (Delivery Address): `আপনার নাম*`, `আপনার ফোন নম্বর লিখুন*`, `সম্পূর্ণ ঠিকানা*` (textarea).
    - `"অনুগ্রহ করে একটি ডেলিভারি অপশন নির্বাচন করুন"` (Delivery Zone Radios): `Dhaka সিটি এর ভিতরে (৳ 80)` vs `Dhaka সিটি এর বাইরে (৳ 150)` (default selected, `#F05C4F` radio accent).
    - `"একটি পেমেন্ট অপশন নির্বাচন করুন"` (Payment Cards): `Cash on Delivery` (selected with `#128C7E` border + checkmark badge) and `Bkash`.
  - **Right Column**:
    - `"অর্ডার আইটেম (1 Items)"`: Item row with inline `- 1 +` stepper and `×` remove button.
    - Totals breakdown: `সাব টোটাল`, `ডিসকাউন্ট`, `ডেলিভারি চার্জ`, `সর্বমোট`.
    - Expandable coupon link: `"আপনার কাছে কি কোনো কুপন কোড আছে?"` (reveals `Have coupon any code? Enter Here..` + `Apply` button).
    - Actions: `"← কার্টে ফিরে যান"` back link + `"✓ অর্ডার নিশ্চিত করুন"` (`#F05C4F`) confirm order CTA.

### 4.7 Auth & Info Pages
- **Login (`/login`) & Signup (`/signup`)**: Centered minimal auth cards (`Email or Phone No *`, `Password *`, `"Forget password?"`, `"Create an account"`).
- **Protected Views**: `/order-tracking` and `/my-wishlist` redirect unauthenticated visitors to `/login?navigateFrom=...`.
- **All Categories (`/product-categories`)**: Displays category grid plus a `"Recent Product"` 5-column product feed.
- **CMS / Policy Pages (`/pages/...`)**: Routes exist in footer (`about-us`, `faq`, `privacy-policy`, `return-and-refund-policy`, `terms-and-conditions`, `why-shop-online-with-us`, `online-payment-methods`, `after-sales-support`), currently showing `"Coming Soon..."` placeholders on the reference store.

---

## 5. Responsive Behavior Analysis

| Feature / Region | Desktop (`1440×900`) | Tablet (`768×1024`) | Mobile (`375×812`) |
| :--- | :--- | :--- | :--- |
| **Header** | Fixed 2-row (`150.69px`): Logo + Search + Cart + Auth on row 1; 4 nav links on row 2 | Same 2-row layout, tighter horizontal spacing | Centered logo top row (hides on scroll) + compact bar with `☰` menu (or `<` back on inner pages), `#F05C4F` search bar with `"Search"` button, and Cart icon |
| **Hero Banner** | Full-container (`~1340×345`), square corners | Scales down horizontally (`~740px` wide), slight edge crop on banner artwork | Rounded-corner banner card with horizontal padding |
| **Categories Grid** | 6 columns (`154×142px` cards) | 6 columns (visually cramped at `768px`, causing label wrapping/clipping) | White card container with **2-column** grid |
| **Product Grids** | 5 cols (home) / 4 cols (listing) | Narrower multi-column grid | **2-column** grid; inline `"কার্ট"` text collapses to icon-only `#F05C4F` cart button |
| **Countdown Timer** | Inline right of section title (`Flash Deals`, `New Arraival`, `Popular products`) | Inline right of section title | Stacks cleanly **below** the section title (`0-18 Hours`, `0-50 Mins`, `0-38 Sec`) |
| **Listing Filters** | Persistent left sidebar (`Categories` + `Brands`) | Condensed sidebar / responsive layout | Hidden behind a top-right filter icon button (`filter_list`) opening a drawer/modal |
| **Bottom Navigation** | None | None | Fixed bottom bar (`Bottom Nav 5`) with 4 tabs: `Home` (active `#F05C4F`), `Categories` (drawer), `Chat` (WhatsApp/Call), `Account` |

> **Responsive Improvement Target for Our Build**: Fix the `768px` tablet breakpoint by switching Categories to `3` columns on tablet (`6` on desktop, `2` on mobile) and using fluid aspect-ratio hero banners so artwork never clips.

---

## 6. Pages to Recreate

1. **Homepage (`/`)**: Hero slider, Categories grid, Tag sections (`Flash Deals`, `New Arrivals`, `Popular Products`, `Best Sale Products`) with countdown timers.
2. **All Categories (`/product-categories`)**: Complete category/subcategory directory + recent products feed.
3. **Product Catalog / Search / Filter (`/products`)**: Category & subcategory tree, brand filters, search query results, sort selector (UX enhancement), pagination / Load More.
4. **Product Detail Page (`/products/[slug]` or `/[slug]`)**: Image gallery with zoom/thumbnails, variant selectors (size, color swatches), quantity stepper, Add to Cart & Buy Now, specs/description tabs, reviews, related products.
5. **Shopping Cart (`/cart`)**: Selectable line items, quantity controls, summary panel, plus recommended products (`You May Like`).
6. **Guest / Easy Checkout (`/checkout`)**: Delivery address form, inside/outside Dhaka shipping zone selector, payment method cards (COD, bKash / online payment), live item qty editor, coupon code application, order confirmation page (`/order-success/[id]`).
7. **Authentication (`/login`, `/signup`, `/forgot-password`)**: Phone/email + password login, registration, password reset.
8. **Customer Account (`/account`, `/my-wishlist`, `/order-tracking`)**: Profile, saved addresses, order history, real-time order status tracking, wishlist management.
9. **Content & Policy Pages (`/pages/*`)**: Complete implementations (not `"Coming Soon"`) for `About Us`, `FAQ`, `Contact`, `Privacy Policy`, `Terms & Conditions`, `Return & Refund Policy`, `Payment Methods`, and `After Sales Support`.
10. **Admin / Storefront Management (for full-stack platform)**: Product/variant CRUD, category & brand management, tag/flash-deal scheduling, order status management, coupon codes, and hero banner management.

---

## 7. Complete E-Commerce Feature Inventory

### Storefront & Discovery
- Fixed/sticky header with live autocomplete search & rotating category hints
- Multi-slide hero banner carousel
- Category & subcategory hierarchy (e.g., `Baby Diaper` → `Baby Pant system`, `Baby Belt System`)
- Tag-based merchandising sections (`Flash Deals`, `New Arrivals`, `Popular Products`, `Best Sale Products`)
- Countdown timers per promotional tag section
- Brand directory filtering (multi-brand catalog support)
- Out-of-stock state handling (`"স্টক শেষ"` / disabled CTA)
- Discount percentage auto-calculation (`-XX% OFF`) & savings display (`৳ X Off`)

### Product Detail & Conversion
- Multi-image gallery with thumbnail carousel
- Multi-attribute product variations (Size pills + Color image swatches)
- Wishlist toggle (authenticated or local persistence)
- Dual conversion CTAs: `Add to Cart` + instant `Order Now`
- Product Description (`See More` toggle) & Customer Reviews tab
- Related Products sidebar & Cart `You May Like` cross-sell grid

### Cart & Checkout
- Persistent shopping cart with header badge counter
- Item-level selection checkboxes, quantity steppers, and item removal
- Single-page Easy Checkout (no mandatory login)
- Zone-based delivery fee calculation (Inside Dhaka `৳ 80` vs Outside Dhaka `৳ 150`)
- Payment method selection (Cash on Delivery, bKash)
- Coupon / promo code validation & discount line item
- Order summary recalculation in real time

### Mobile, Support & Account
- Mobile bottom navigation bar (`Home`, `Categories`, `Chat`, `Account`)
- Slide-out mobile category drawer & filter drawer
- Floating live chat / WhatsApp support widget
- Customer registration, login, order tracking, and wishlist pages

---

## 8. Captured Reference Screenshots

All 15 reference screenshots from this inspection are stored for visual comparison in:
`C:\Users\HP\.gemini\antigravity\brain\cefe4746-f123-431b-9f32-d2e460e01260\scratch\screenshots\`

- [01-desktop-homepage-top.png](file:///C:/Users/HP/.gemini/antigravity/brain/cefe4746-f123-431b-9f32-d2e460e01260/scratch/screenshots/01-desktop-homepage-top.png) — Desktop `1440×900` above-the-fold
- [02-desktop-homepage-full.png](file:///C:/Users/HP/.gemini/antigravity/brain/cefe4746-f123-431b-9f32-d2e460e01260/scratch/screenshots/02-desktop-homepage-full.png) — Desktop full-page scroll capture
- [03-desktop-homepage-footer.png](file:///C:/Users/HP/.gemini/antigravity/brain/cefe4746-f123-431b-9f32-d2e460e01260/scratch/screenshots/03-desktop-homepage-footer.png) — Desktop bottom products & 4-column footer
- [04-search-autocomplete.png](file:///C:/Users/HP/.gemini/antigravity/brain/cefe4746-f123-431b-9f32-d2e460e01260/scratch/screenshots/04-search-autocomplete.png) — Live search autocomplete dropdown
- [05-search-results.png](file:///C:/Users/HP/.gemini/antigravity/brain/cefe4746-f123-431b-9f32-d2e460e01260/scratch/screenshots/05-search-results.png) — Search results page (`/products?searchQuery=diaper`)
- [06-category-page.png](file:///C:/Users/HP/.gemini/antigravity/brain/cefe4746-f123-431b-9f32-d2e460e01260/scratch/screenshots/06-category-page.png) — Category page with expanded subcategories (`/products?categories=baby-diaper`)
- [07-pdp-simple.png](file:///C:/Users/HP/.gemini/antigravity/brain/cefe4746-f123-431b-9f32-d2e460e01260/scratch/screenshots/07-pdp-simple.png) — Simple Product Detail Page
- [08-pdp-after-add-to-cart.png](file:///C:/Users/HP/.gemini/antigravity/brain/cefe4746-f123-431b-9f32-d2e460e01260/scratch/screenshots/08-pdp-after-add-to-cart.png) — PDP after adding item to cart
- [09-pdp-multi-variant.png](file:///C:/Users/HP/.gemini/antigravity/brain/cefe4746-f123-431b-9f32-d2e460e01260/scratch/screenshots/09-pdp-multi-variant.png) — Multi-variant PDP (sizes, color swatches, thumbnail strip)
- [10-cart-page.png](file:///C:/Users/HP/.gemini/antigravity/brain/cefe4746-f123-431b-9f32-d2e460e01260/scratch/screenshots/10-cart-page.png) — Cart page & `You May Like` section
- [11-checkout-page.png](file:///C:/Users/HP/.gemini/antigravity/brain/cefe4746-f123-431b-9f32-d2e460e01260/scratch/screenshots/11-checkout-page.png) — Single-page Easy Checkout
- [12-tablet-homepage.png](file:///C:/Users/HP/.gemini/antigravity/brain/cefe4746-f123-431b-9f32-d2e460e01260/scratch/screenshots/12-tablet-homepage.png) — Tablet `768×1024` homepage
- [13-mobile-homepage-top.png](file:///C:/Users/HP/.gemini/antigravity/brain/cefe4746-f123-431b-9f32-d2e460e01260/scratch/screenshots/13-mobile-homepage-top.png) — Mobile `375×812` homepage top
- [14-mobile-homepage-scrolled.png](file:///C:/Users/HP/.gemini/antigravity/brain/cefe4746-f123-431b-9f32-d2e460e01260/scratch/screenshots/14-mobile-homepage-scrolled.png) — Mobile `375×812` product cards & bottom nav
- [15-mobile-category-page.png](file:///C:/Users/HP/.gemini/antigravity/brain/cefe4746-f123-431b-9f32-d2e460e01260/scratch/screenshots/15-mobile-category-page.png) — Mobile `375×812` category listing
