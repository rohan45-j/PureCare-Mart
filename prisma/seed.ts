import "dotenv/config";
import {
  BannerPlacement,
  DiscountType,
  InventoryTransactionType,
  MenuLocation,
  PrismaClient,
} from "@prisma/client";
import { PERMISSION_DEFINITIONS, PERMISSIONS } from "../src/lib/constants/permissions";

const prisma = new PrismaClient();

async function main() {
  console.info("Seeding RBAC permissions and roles...");

  // 1. Permissions
  for (const def of PERMISSION_DEFINITIONS) {
    await prisma.permission.upsert({
      where: { key: def.key },
      update: {
        module: def.module,
        action: def.action,
        description: def.description,
      },
      create: def,
    });
  }

  const allPerms = await prisma.permission.findMany();
  const permIdByKey = new Map(allPerms.map((p) => [p.key, p.id]));

  const roleConfigs: Array<{
    name: string;
    slug: string;
    description: string;
    isSystem: boolean;
    permissionKeys: string[];
  }> = [
    {
      name: "Super Admin",
      slug: "super-admin",
      description: "Full unrestricted administrative access",
      isSystem: true,
      permissionKeys: allPerms.map((p) => p.key),
    },
    {
      name: "Admin",
      slug: "admin",
      description: "Full store operations access excluding system role matrix edits",
      isSystem: true,
      permissionKeys: allPerms
        .filter((p) => p.module !== "roles")
        .map((p) => p.key),
    },
    {
      name: "Manager",
      slug: "manager",
      description: "Manages catalog, orders, customers, promotions, and CMS",
      isSystem: true,
      permissionKeys: [
        PERMISSIONS.ANALYTICS_READ,
        PERMISSIONS.REPORTS_READ,
        PERMISSIONS.PRODUCTS_READ,
        PERMISSIONS.PRODUCTS_WRITE,
        PERMISSIONS.CATEGORIES_READ,
        PERMISSIONS.CATEGORIES_WRITE,
        PERMISSIONS.BRANDS_READ,
        PERMISSIONS.BRANDS_WRITE,
        PERMISSIONS.INVENTORY_READ,
        PERMISSIONS.INVENTORY_WRITE,
        PERMISSIONS.ORDERS_READ,
        PERMISSIONS.ORDERS_WRITE,
        PERMISSIONS.CUSTOMERS_READ,
        PERMISSIONS.CUSTOMERS_WRITE,
        PERMISSIONS.COUPONS_READ,
        PERMISSIONS.COUPONS_WRITE,
        PERMISSIONS.PAYMENTS_READ,
        PERMISSIONS.PAYMENTS_WRITE,
        PERMISSIONS.SHIPPING_READ,
        PERMISSIONS.SHIPPING_WRITE,
        PERMISSIONS.REVIEWS_READ,
        PERMISSIONS.REVIEWS_WRITE,
        PERMISSIONS.CMS_READ,
        PERMISSIONS.CMS_WRITE,
      ],
    },
    {
      name: "Product Manager",
      slug: "product-manager",
      description: "Manages products, categories, brands, inventory, and banners",
      isSystem: true,
      permissionKeys: [
        PERMISSIONS.ANALYTICS_READ,
        PERMISSIONS.PRODUCTS_READ,
        PERMISSIONS.PRODUCTS_WRITE,
        PERMISSIONS.PRODUCTS_DELETE,
        PERMISSIONS.CATEGORIES_READ,
        PERMISSIONS.CATEGORIES_WRITE,
        PERMISSIONS.BRANDS_READ,
        PERMISSIONS.BRANDS_WRITE,
        PERMISSIONS.INVENTORY_READ,
        PERMISSIONS.INVENTORY_WRITE,
        PERMISSIONS.CMS_READ,
        PERMISSIONS.CMS_WRITE,
        PERMISSIONS.REVIEWS_READ,
        PERMISSIONS.REVIEWS_WRITE,
      ],
    },
    {
      name: "Order Manager",
      slug: "order-manager",
      description: "Processes orders, shipments, payments, and customer inquiries",
      isSystem: true,
      permissionKeys: [
        PERMISSIONS.ANALYTICS_READ,
        PERMISSIONS.ORDERS_READ,
        PERMISSIONS.ORDERS_WRITE,
        PERMISSIONS.CUSTOMERS_READ,
        PERMISSIONS.CUSTOMERS_WRITE,
        PERMISSIONS.INVENTORY_READ,
        PERMISSIONS.SHIPPING_READ,
        PERMISSIONS.PAYMENTS_READ,
        PERMISSIONS.PAYMENTS_WRITE,
      ],
    },
    {
      name: "Support Staff",
      slug: "support-staff",
      description: "Assists customers with order tracking, reviews, and inquiries",
      isSystem: true,
      permissionKeys: [
        PERMISSIONS.ANALYTICS_READ,
        PERMISSIONS.ORDERS_READ,
        PERMISSIONS.CUSTOMERS_READ,
        PERMISSIONS.REVIEWS_READ,
        PERMISSIONS.REVIEWS_WRITE,
        PERMISSIONS.CMS_READ,
      ],
    },
  ];

  for (const rc of roleConfigs) {
    const role = await prisma.role.upsert({
      where: { slug: rc.slug },
      update: {
        name: rc.name,
        description: rc.description,
        isSystem: rc.isSystem,
      },
      create: {
        name: rc.name,
        slug: rc.slug,
        description: rc.description,
        isSystem: rc.isSystem,
      },
    });

    await prisma.rolePermission.deleteMany({ where: { roleId: role.id } });
    const ids = rc.permissionKeys
      .map((k) => permIdByKey.get(k))
      .filter((id): id is string => Boolean(id));

    await prisma.rolePermission.createMany({
      data: ids.map((permissionId) => ({ roleId: role.id, permissionId })),
      skipDuplicates: true,
    });
  }

  // 2. Store Settings
  console.info("Seeding Store Settings...");
  await prisma.storeSetting.upsert({
    where: { id: "default" },
    update: {
      announcementActive: true,
    },
    create: {
      id: "default",
      storeName: process.env.SEED_STORE_NAME || "PureCare Mart",
      tagline:
        "Trusted Online Baby, Diaper & Family Care Essentials Store in Bangladesh",
      supportEmail: "support@purecaremart.example",
      supportPhone: "+8801600000000",
      whatsappNumber: "+8801600000000",
      address: "Dhaka, Bangladesh",
      currencyCode: "BDT",
      currencySymbol: "৳",
      primaryColor: "#F05C4F",
      secondaryColor: "#128C7E",
      announcementText: "Fast Nationwide Delivery • Inside Dhaka ৳80 • Cash on Delivery Available",
      announcementActive: true,
      seoTitle: "PureCare Mart — Baby Diapers, Wipes, Formula & Family Essentials",
      seoDescription:
        "Shop genuine baby diapers, wet wipes, formula milk, adult care, and maternal essentials with fast delivery across Bangladesh.",
      socialLinks: {
        facebook: "https://facebook.com/",
        instagram: "https://instagram.com/",
        youtube: "https://youtube.com/",
      },
      homepageConfig: {
        showHero: true,
        showCategories: true,
        categoriesTitle: "Categories",
        showPromoBanners: true,
        showCouponStrip: true,
        showFeaturedProducts: true,
        featuredProductsTitle: "Featured Products",
        showBrands: true,
        brandsTitle: "Shop by Brands",
        showPromoContent: true,
        blockOrder: [
          "hero",
          "categories",
          "sections",
          "coupons",
          "promoBanners",
          "featuredProducts",
          "brands",
          "promoContent",
        ],
        promoHighlights: [
          {
            title: "100% Authentic Goods",
            subtitle: "Directly sourced genuine baby & family essentials",
          },
          {
            title: "Fast Delivery Across BD",
            subtitle: "Inside Dhaka ৳80 • Outside Dhaka ৳150",
          },
          {
            title: "Cash on Delivery & Online Pay",
            subtitle: "Pay securely at your doorstep or online",
          },
          {
            title: "Easy 7-Day Returns",
            subtitle: "Hassle-free exchange on sealed unused packs",
          },
        ],
      },
    },
  });

  // 3. Shipping Zones & Methods
  console.info("Seeding Shipping Zones & Methods...");
  const insideDhaka = await prisma.shippingZone.upsert({
    where: { code: "INSIDE_DHAKA" },
    update: { isDefault: true },
    create: {
      name: "Inside Dhaka City",
      code: "INSIDE_DHAKA",
      isDefault: true,
      isActive: true,
      sortOrder: 1,
    },
  });

  const outsideDhaka = await prisma.shippingZone.upsert({
    where: { code: "OUTSIDE_DHAKA" },
    update: { isDefault: false },
    create: {
      name: "Outside Dhaka City",
      code: "OUTSIDE_DHAKA",
      isDefault: false,
      isActive: true,
      sortOrder: 2,
    },
  });

  await prisma.shippingMethod.upsert({
    where: { code: "DHAKA_STANDARD" },
    update: {},
    create: {
      shippingZoneId: insideDhaka.id,
      name: "Standard Home Delivery (Inside Dhaka)",
      code: "DHAKA_STANDARD",
      fee: 80,
      estimatedDays: "1-2 business days",
      isDefault: true,
      isActive: true,
      sortOrder: 1,
    },
  });

  await prisma.shippingMethod.upsert({
    where: { code: "NATIONWIDE_STANDARD" },
    update: {},
    create: {
      shippingZoneId: outsideDhaka.id,
      name: "Nationwide Courier Delivery (Outside Dhaka)",
      code: "NATIONWIDE_STANDARD",
      fee: 150,
      estimatedDays: "2-4 business days",
      isDefault: true,
      isActive: true,
      sortOrder: 1,
    },
  });

  // 4. Navigation Menus
  const existingMenus = await prisma.navigationMenu.count();
  if (existingMenus === 0) {
    console.info("Seeding Navigation Menus...");
    await prisma.navigationMenu.createMany({
      data: [
        { location: MenuLocation.HEADER, label: "Home", href: "/", sortOrder: 1 },
        { location: MenuLocation.HEADER, label: "Products", href: "/products", sortOrder: 2 },
        { location: MenuLocation.HEADER, label: "Track Order", href: "/account/orders", sortOrder: 3 },
        { location: MenuLocation.HEADER, label: "About Us", href: "/about", sortOrder: 4 },
        { location: MenuLocation.HEADER, label: "Contact", href: "/contact", sortOrder: 5 },

        { location: MenuLocation.FOOTER_QUICK, label: "About Us", href: "/about", sortOrder: 1 },
        { location: MenuLocation.FOOTER_QUICK, label: "Contact Us", href: "/contact", sortOrder: 2 },
        { location: MenuLocation.FOOTER_QUICK, label: "Privacy Policy", href: "/privacy-policy", sortOrder: 3 },
        { location: MenuLocation.FOOTER_QUICK, label: "Terms & Conditions", href: "/terms", sortOrder: 4 },

        { location: MenuLocation.FOOTER_USEFUL, label: "All Products", href: "/products", sortOrder: 1 },
        { location: MenuLocation.FOOTER_USEFUL, label: "Shopping Cart", href: "/cart", sortOrder: 2 },
        { location: MenuLocation.FOOTER_USEFUL, label: "My Account", href: "/account", sortOrder: 3 },
        { location: MenuLocation.FOOTER_USEFUL, label: "Order History", href: "/account/orders", sortOrder: 4 },
      ],
    });
  }

  // 5. CMS Pages
  console.info("Seeding CMS Pages...");
  const defaultPages = [
    {
      title: "About Us",
      slug: "about",
      contentHtml:
        "<p>We provide authentic baby care, diaper essentials, wipes, infant nutrition, and family wellness products across Bangladesh with reliable cash-on-delivery and digital payment options.</p>",
    },
    {
      title: "Privacy Policy",
      slug: "privacy-policy",
      contentHtml:
        "<p>We respect your privacy and protect customer contact and shipping details strictly for order fulfillment and customer support.</p>",
    },
    {
      title: "Terms & Conditions",
      slug: "terms",
      contentHtml:
        "<p>Orders are confirmed upon verification. Unused, sealed items may be returned within 7 days subject to inspection.</p>",
    },
  ];

  for (const p of defaultPages) {
    await prisma.page.upsert({
      where: { slug: p.slug },
      update: {},
      create: p,
    });
  }

  // 6. Categories & Brands
  console.info("Seeding Categories & Brands...");
  const babyDiaperCat = await prisma.category.upsert({
    where: { slug: "baby-diaper" },
    update: { iconUrl: "/images/categories/baby-diapers.svg" },
    create: {
      name: "Baby Diapers",
      slug: "baby-diaper",
      iconUrl: "/images/categories/baby-diapers.svg",
      sortOrder: 1,
      isActive: true,
      isFeatured: true,
    },
  });

  const pantSubCat = await prisma.category.upsert({
    where: { slug: "baby-pant-system" },
    update: { iconUrl: "/images/categories/baby-diapers.svg" },
    create: {
      name: "Baby Pant System",
      slug: "baby-pant-system",
      iconUrl: "/images/categories/baby-diapers.svg",
      parentId: babyDiaperCat.id,
      sortOrder: 1,
      isActive: true,
    },
  });

  await prisma.category.upsert({
    where: { slug: "baby-belt-system" },
    update: { iconUrl: "/images/categories/baby-diapers.svg" },
    create: {
      name: "Baby Belt System",
      slug: "baby-belt-system",
      iconUrl: "/images/categories/baby-diapers.svg",
      parentId: babyDiaperCat.id,
      sortOrder: 2,
      isActive: true,
    },
  });

  const extraCats = [
    {
      name: "Baby Formula Milk",
      slug: "baby-formula-milk",
      iconUrl: "/images/categories/baby-formula.svg",
      sortOrder: 2,
    },
    {
      name: "Baby Wipes",
      slug: "baby-wipes",
      iconUrl: "/images/categories/baby-wipes.svg",
      sortOrder: 3,
    },
    {
      name: "Adult Diapers",
      slug: "adult-diapers",
      iconUrl: "/images/categories/adult-diapers.svg",
      sortOrder: 4,
    },
    {
      name: "Baby Care",
      slug: "baby-care",
      iconUrl: "/images/categories/baby-care.svg",
      sortOrder: 5,
    },
    {
      name: "Moms & Ladies Care",
      slug: "moms-ladies-care",
      iconUrl: "/images/categories/moms-care.svg",
      sortOrder: 6,
    },
  ];

  for (const c of extraCats) {
    await prisma.category.upsert({
      where: { slug: c.slug },
      update: { iconUrl: c.iconUrl },
      create: {
        name: c.name,
        slug: c.slug,
        iconUrl: c.iconUrl,
        sortOrder: c.sortOrder,
        isActive: true,
        isFeatured: true,
      },
    });
  }

  const brandA = await prisma.brand.upsert({
    where: { slug: "cloudsoft" },
    update: { logoUrl: "/images/brands/cloudsoft.svg" },
    create: {
      name: "CloudSoft",
      slug: "cloudsoft",
      logoUrl: "/images/brands/cloudsoft.svg",
      isFeatured: true,
      sortOrder: 1,
    },
  });

  const brandB = await prisma.brand.upsert({
    where: { slug: "littlenest" },
    update: { logoUrl: "/images/brands/littlenest.svg" },
    create: {
      name: "LittleNest",
      slug: "littlenest",
      logoUrl: "/images/brands/littlenest.svg",
      isFeatured: true,
      sortOrder: 2,
    },
  });

  const brandC = await prisma.brand.upsert({
    where: { slug: "nutrigrow" },
    update: { logoUrl: "/images/brands/nutrigrow.svg" },
    create: {
      name: "NutriGrow",
      slug: "nutrigrow",
      logoUrl: "/images/brands/nutrigrow.svg",
      isFeatured: true,
      sortOrder: 3,
    },
  });

  const brandD = await prisma.brand.upsert({
    where: { slug: "gentlestep" },
    update: { logoUrl: "/images/brands/gentlestep.svg" },
    create: {
      name: "GentleStep",
      slug: "gentlestep",
      logoUrl: "/images/brands/gentlestep.svg",
      isFeatured: true,
      sortOrder: 4,
    },
  });

  // 7. Homepage Sections
  console.info("Seeding Homepage Sections...");
  const countdownDate = new Date(Date.now() + 1000 * 60 * 60 * 24 * 7);
  const sectionDefs = [
    { title: "Flash Deals", slug: "flash-deals", hasCountdown: true, countdownEndsAt: countdownDate, sortOrder: 1 },
    { title: "New Arrivals", slug: "new-arrivals", hasCountdown: true, countdownEndsAt: countdownDate, sortOrder: 2 },
    { title: "Popular Products", slug: "popular-products", hasCountdown: true, countdownEndsAt: countdownDate, sortOrder: 3 },
    { title: "Best Sale Products", slug: "best-sale-products", hasCountdown: false, countdownEndsAt: null, sortOrder: 4 },
  ];

  const sections: Array<{ id: string }> = [];
  for (const sec of sectionDefs) {
    const s = await prisma.homepageSection.upsert({
      where: { slug: sec.slug },
      update: {},
      create: sec,
    });
    sections.push(s);
  }

  // 8. Ensure Sample Catalog Products, Images, Coupons & Banners
  const existingProducts = await prisma.product.findMany({
    include: { images: true },
  });

  const starterImageBySlug: Record<string, string> = {
    "cloudsoft-ultra-thin-pant-diaper-m-46-pcs":
      "/images/products/pant-diaper-m46.jpg",
    "littlenest-gentle-baby-wipes-80x3": "/images/products/baby-wipes-pack.jpg",
  };

  for (const existing of existingProducts) {
    const imgUrl = starterImageBySlug[existing.slug];
    if (imgUrl && existing.images.length === 0) {
      await prisma.productImage.create({
        data: {
          productId: existing.id,
          url: imgUrl,
          altText: existing.title,
          isPrimary: true,
          sortOrder: 0,
        },
      });
    }
  }

  const catalogSamples = [
    {
      title: "CloudSoft Ultra Thin Pant Diaper (6-11 kg) 46 Pcs",
      slug: "cloudsoft-ultra-thin-pant-diaper-m-46-pcs",
      shortDescription: "Breathable 12-hour leak-lock pant diapers gentle on baby skin.",
      descriptionHtml:
        "<p>Designed with soft elastic waistband, breathable cottony top sheet, and rapid absorption core for day and night comfort.</p>",
      categoryId: pantSubCat.id,
      brandId: brandA.id,
      regularPrice: 2190,
      salePrice: 1740,
      sku: "CS-PANT-M46",
      variantTitle: "M (6-11 kg) - 46 Pcs",
      size: "M",
      stock: 50,
      imageUrl: "/images/products/pant-diaper-m46.jpg",
      sectionIndexes: [0, 2],
    },
    {
      title: "LittleNest Gentle Baby Wipes 80 Sheets (Pack of 3)",
      slug: "littlenest-gentle-baby-wipes-80x3",
      shortDescription: "99% purified water, fragrance-free & alcohol-free wipes.",
      descriptionHtml:
        "<p>Hypoallergenic extra-soft baby wipes enriched with soothing chamomile and aloe vera.</p>",
      categoryId: (
        await prisma.category.findUniqueOrThrow({ where: { slug: "baby-wipes" } })
      ).id,
      brandId: brandB.id,
      regularPrice: 650,
      salePrice: 490,
      sku: "LN-WIPE-240",
      variantTitle: "Pack of 3 (240 Sheets)",
      size: null,
      stock: 80,
      imageUrl: "/images/products/baby-wipes-pack.jpg",
      sectionIndexes: [1, 3],
    },
    {
      title: "NutriGrow Stage 2 Infant Formula Milk Tin (800g)",
      slug: "nutrigrow-stage-2-infant-formula-800g",
      shortDescription: "Balanced DHA, ARA & prebiotic nutrition for 6–12 months.",
      descriptionHtml:
        "<p>Complete daily follow-up milk formula sealed in hygienic tin packaging with measuring scoop.</p>",
      categoryId: (
        await prisma.category.findUniqueOrThrow({
          where: { slug: "baby-formula-milk" },
        })
      ).id,
      brandId: brandC.id,
      regularPrice: 1950,
      salePrice: 1690,
      sku: "NG-FORM-800",
      variantTitle: "Stage 2 - 800g Tin",
      size: "800g",
      stock: 35,
      imageUrl: "/images/products/baby-formula-tin.jpg",
      sectionIndexes: [0, 2],
    },
    {
      title: "LittleNest Tear-Free Baby Wash & Soothing Lotion Duo",
      slug: "littlenest-tear-free-wash-lotion-duo",
      shortDescription: "Dermatologically tested pH-balanced daily bath & moisture set.",
      descriptionHtml:
        "<p>Mild sulfate-free head-to-toe cleanser paired with calendula daily baby moisturizer.</p>",
      categoryId: (
        await prisma.category.findUniqueOrThrow({ where: { slug: "baby-care" } })
      ).id,
      brandId: brandB.id,
      regularPrice: 1180,
      salePrice: 920,
      sku: "LN-CARE-DUO",
      variantTitle: "2x 300ml Combo",
      size: "300ml",
      stock: 42,
      imageUrl: "/images/products/baby-care-lotion.jpg",
      sectionIndexes: [1, 2],
    },
    {
      title: "GentleStep Comfort Care Adult Diaper Pants (10 Pcs)",
      slug: "gentlestep-comfort-adult-diaper-pants-10",
      shortDescription: "360-degree anti-leak pull-up underwear with odor lock core.",
      descriptionHtml:
        "<p>Soft breathable pull-up pant style protection designed for active seniors and overnight care.</p>",
      categoryId: (
        await prisma.category.findUniqueOrThrow({ where: { slug: "adult-diapers" } })
      ).id,
      brandId: brandD.id,
      regularPrice: 950,
      salePrice: 780,
      sku: "GS-ADULT-L10",
      variantTitle: "L (10 Pants)",
      size: "L",
      stock: 40,
      imageUrl: "/images/products/adult-diaper-pack.jpg",
      sectionIndexes: [0, 3],
    },
    {
      title: "GentleStep Ultra-Soft Maternity Hygiene Care (20 Pads)",
      slug: "gentlestep-maternity-hygiene-pads-20",
      shortDescription: "Extra-long pure cotton maternity pads for sensitive recovery.",
      descriptionHtml:
        "<p>Cushioned breathable pure cotton top sheet with wings for secure postnatal and maternal comfort.</p>",
      categoryId: (
        await prisma.category.findUniqueOrThrow({
          where: { slug: "moms-ladies-care" },
        })
      ).id,
      brandId: brandD.id,
      regularPrice: 480,
      salePrice: 390,
      sku: "GS-MOM-20",
      variantTitle: "20 Extra-Long Pads",
      size: "XL",
      stock: 60,
      imageUrl: "/images/products/moms-care-pack.svg",
      sectionIndexes: [1, 3],
    },
  ];

  console.info("Seeding Sample Catalog Products & Coupons...");
  for (const item of catalogSamples) {
    const exists = await prisma.product.findUnique({ where: { slug: item.slug } });
    if (exists) continue;

    const prod = await prisma.product.create({
      data: {
        title: item.title,
        slug: item.slug,
        shortDescription: item.shortDescription,
        descriptionHtml: item.descriptionHtml,
        categoryId: item.categoryId,
        brandId: item.brandId,
        baseRegularPrice: item.regularPrice,
        baseSalePrice: item.salePrice,
        isActive: true,
        isFeatured: true,
        images: {
          create: [
            {
              url: item.imageUrl,
              altText: item.title,
              isPrimary: true,
              sortOrder: 0,
            },
          ],
        },
        homepageSections: {
          create: item.sectionIndexes.map((idx, orderIdx) => ({
            sectionId: sections[idx].id,
            sortOrder: orderIdx + 1,
          })),
        },
      },
    });

    const variant = await prisma.productVariant.create({
      data: {
        productId: prod.id,
        sku: item.sku,
        title: item.variantTitle,
        size: item.size,
        regularPrice: item.regularPrice,
        salePrice: item.salePrice,
        isDefault: true,
      },
    });

    const inv = await prisma.inventory.create({
      data: {
        variantId: variant.id,
        quantityOnHand: item.stock,
        lowStockThreshold: 8,
      },
    });

    await prisma.inventoryTransaction.create({
      data: {
        inventoryId: inv.id,
        variantId: variant.id,
        type: InventoryTransactionType.INITIAL,
        quantityDelta: item.stock,
        balanceAfter: item.stock,
        referenceType: "SEED",
        note: "Initial seed inventory",
      },
    });
  }

  // Ensure each homepage section shows up to 5 balanced products on 5-column grids
  const allCatalogProducts = await prisma.product.findMany({
    where: { isActive: true },
    orderBy: { createdAt: "asc" },
    take: 6,
  });
  for (let sIdx = 0; sIdx < sections.length; sIdx++) {
    const sec = sections[sIdx];
    const existingCount = await prisma.homepageSectionProduct.count({
      where: { sectionId: sec.id },
    });
    if (existingCount < 5 && allCatalogProducts.length >= 5) {
      const rotated = [
        ...allCatalogProducts.slice(sIdx % allCatalogProducts.length),
        ...allCatalogProducts.slice(0, sIdx % allCatalogProducts.length),
      ].slice(0, 5);
      await prisma.homepageSectionProduct.createMany({
        data: rotated.map((p, idx) => ({
          sectionId: sec.id,
          productId: p.id,
          sortOrder: idx + 1,
        })),
        skipDuplicates: true,
      });
    }
  }

  await prisma.coupon.upsert({
    where: { code: "WELCOME100" },
    update: {},
    create: {
      code: "WELCOME100",
      description: "৳100 off on orders above ৳1,000",
      discountType: DiscountType.FIXED,
      discountValue: 100,
      minOrderAmount: 1000,
      isActive: true,
    },
  });

  const bannerCount = await prisma.banner.count();
  if (bannerCount === 0) {
    await prisma.banner.create({
      data: {
        title: "Mega Baby Care & Diaper Savings",
        subtitle: "Up to 35% off on trusted daily essentials",
        desktopImageUrl: "/images/hero-placeholder-desktop.svg",
        mobileImageUrl: "/images/hero-placeholder-mobile.svg",
        targetUrl: "/products",
        placement: BannerPlacement.HERO,
        sortOrder: 1,
        isActive: true,
      },
    });
  }
  if (bannerCount < 2) {
    await prisma.banner.createMany({
      data: [
        {
          title: "Free Delivery & Combo Savings",
          subtitle: "Bundle diapers & wipes for extra family savings",
          desktopImageUrl: "/images/hero-banner-2.svg",
          mobileImageUrl: "/images/hero-placeholder-mobile.svg",
          targetUrl: "/products",
          placement: BannerPlacement.HERO,
          sortOrder: 2,
          isActive: true,
        },
        {
          title: "Newborn Care Bundle Deal",
          subtitle: "Save extra on starter kits",
          desktopImageUrl: "/images/promo-banner-1.svg",
          targetUrl: "/categories/baby-care",
          placement: BannerPlacement.PROMO,
          sortOrder: 1,
          isActive: true,
        },
        {
          title: "Inside Dhaka Express Delivery",
          subtitle: "Get essentials delivered fast",
          desktopImageUrl: "/images/promo-banner-2.svg",
          targetUrl: "/products",
          placement: BannerPlacement.PROMO,
          sortOrder: 2,
          isActive: true,
        },
      ],
    });
  }

  console.info("Seed completed successfully.");
}

main()
  .catch((e) => {
    console.error("Seed failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
