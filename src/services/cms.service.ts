import { unstable_cache } from "next/cache";
import { BannerPlacement, MenuLocation, OrderStatus } from "@prisma/client";
import { CACHE_TAGS } from "@/lib/cache/storefront-cache";
import { prisma } from "@/lib/db/prisma";
import { simulatedProviders } from "@/lib/payments/mode";
import { getEffectivePaymentMode } from "./payment-config.service";
async function fetchPublicStoreBootstrapUncached() {
  const [settings, menus, shippingZones] = await Promise.all([
    prisma.storeSetting.findUnique({ where: { id: "default" } }),
    prisma.navigationMenu.findMany({
      where: { isActive: true, parentId: null },
      orderBy: [{ sortOrder: "asc" }],
      include: {
        children: {
          where: { isActive: true },
          orderBy: { sortOrder: "asc" },
        },
      },
    }),
    prisma.shippingZone.findMany({
      where: { isActive: true },
      orderBy: [{ isDefault: "desc" }, { sortOrder: "asc" }],
      include: {
        methods: {
          where: { isActive: true },
          orderBy: [{ isDefault: "desc" }, { sortOrder: "asc" }],
        },
      },
    }),
  ]);

  const groupedMenus = {
    header: menus.filter((m) => m.location === MenuLocation.HEADER),
    footerQuick: menus.filter((m) => m.location === MenuLocation.FOOTER_QUICK),
    footerUseful: menus.filter((m) => m.location === MenuLocation.FOOTER_USEFUL),
    mobileDrawer: menus.filter((m) => m.location === MenuLocation.MOBILE_DRAWER),
  };

  const paymentMode = await getEffectivePaymentMode();

  const safeSettings = settings
    ? {
        ...settings,
        paymentConfig: undefined,
        emailConfig: undefined,
      }
    : null;

  return {
    settings: safeSettings,
    menus: groupedMenus,
    shippingZones,
    // Tells the checkout UI whether online payments are simulated (no real
    // charge) or live, and which providers still run on the local simulator.
    payment: {
      mode: paymentMode,
      simulatedProviders: simulatedProviders(paymentMode),
    },
  };
}

const getCachedStoreBootstrap = unstable_cache(
  fetchPublicStoreBootstrapUncached,
  ["storefront-bootstrap"],
  { revalidate: 60, tags: [CACHE_TAGS.BOOTSTRAP, CACHE_TAGS.CATEGORIES] }
);

export async function getPublicStoreBootstrap() {
  try {
    return await getCachedStoreBootstrap();
  } catch {
    return fetchPublicStoreBootstrapUncached();
  }
}

async function fetchPublicHomepageDataUncached() {
  const now = new Date();
  const [
    settings,
    heroBanners,
    promoBanners,
    categories,
    brands,
    sections,
    featuredProducts,
    activeCoupons,
  ] = await Promise.all([
    prisma.storeSetting.findUnique({
      where: { id: "default" },
      select: { homepageConfig: true },
    }),
    prisma.banner.findMany({
      where: {
        isActive: true,
        placement: BannerPlacement.HERO,
        AND: [
          { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
          { OR: [{ endsAt: null }, { endsAt: { gte: now } }] },
        ],
      },
      orderBy: { sortOrder: "asc" },
    }),
    prisma.banner.findMany({
      where: {
        isActive: true,
        placement: BannerPlacement.PROMO,
        AND: [
          { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
          { OR: [{ endsAt: null }, { endsAt: { gte: now } }] },
        ],
      },
      orderBy: { sortOrder: "asc" },
    }),
    prisma.category.findMany({
      where: { isActive: true, isFeatured: true, parentId: null },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: {
        children: {
          where: { isActive: true },
          orderBy: { sortOrder: "asc" },
        },
      },
      take: 30,
    }),
    prisma.brand.findMany({
      where: { isActive: true, isFeatured: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      take: 30,
    }),
    prisma.homepageSection.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
      include: {
        products: {
          orderBy: { sortOrder: "asc" },
          include: {
            product: {
              include: {
                category: { select: { name: true, slug: true } },
                images: {
                  orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }],
                  take: 1,
                },
                variants: {
                  where: { isActive: true },
                  orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
                  include: { inventory: true },
                },
              },
            },
          },
        },
      },
    }),
    prisma.product.findMany({
      where: { isActive: true, isFeatured: true },
      orderBy: { createdAt: "desc" },
      take: 10,
      include: {
        category: { select: { name: true, slug: true } },
        images: {
          orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }],
          take: 1,
        },
        variants: {
          where: { isActive: true },
          orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
          include: { inventory: true },
        },
      },
    }),
    prisma.coupon.findMany({
      where: {
        isActive: true,
        AND: [
          { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
          { OR: [{ endsAt: null }, { endsAt: { gte: now } }] },
        ],
      },
      orderBy: { createdAt: "desc" },
      take: 3,
      select: {
        id: true,
        code: true,
        description: true,
        discountType: true,
        discountValue: true,
        minOrderAmount: true,
        endsAt: true,
      },
    }),
  ]);

  return {
    homepageConfig: (settings?.homepageConfig as Record<string, unknown> | null) ?? null,
    banners: heroBanners,
    promoBanners,
    categories,
    brands,
    featuredProducts,
    activeCoupons,
    sections: sections.map((sec) => ({
      id: sec.id,
      title: sec.title,
      slug: sec.slug,
      subtitle: sec.subtitle,
      hasCountdown: sec.hasCountdown,
      countdownEndsAt: sec.countdownEndsAt,
      products: sec.products
        .map((p) => p.product)
        .filter((p) => p.isActive)
        .slice(0, sec.maxItems),
    })),
  };
}

const getCachedHomepageData = unstable_cache(
  fetchPublicHomepageDataUncached,
  ["storefront-home"],
  {
    revalidate: 60,
    tags: [
      CACHE_TAGS.HOME,
      CACHE_TAGS.PRODUCTS,
      CACHE_TAGS.CATEGORIES,
      CACHE_TAGS.BRANDS,
    ],
  }
);

export async function getPublicHomepageData() {
  try {
    return await getCachedHomepageData();
  } catch {
    return fetchPublicHomepageDataUncached();
  }
}

export async function getAdminDashboardAnalytics() {
  const thirtyDaysAgo = new Date(Date.now() - 1000 * 60 * 60 * 24 * 30);

  const [
    totalOrders,
    pendingOrders,
    completedOrders,
    totalProducts,
    revenueAgg,
    activeCustomers,
    lowStockItems,
    recentOrders,
    statusBreakdown,
    topItemsGrouped,
    recentActivities,
  ] = await Promise.all([
    prisma.order.count(),
    prisma.order.count({
      where: {
        orderStatus: {
          in: [OrderStatus.PENDING, OrderStatus.CONFIRMED, OrderStatus.PROCESSING],
        },
      },
    }),
    prisma.order.count({ where: { orderStatus: OrderStatus.DELIVERED } }),
    prisma.product.count(),
    prisma.order.aggregate({
      where: { orderStatus: { not: OrderStatus.CANCELLED } },
      _sum: { totalAmount: true },
      _avg: { totalAmount: true },
    }),
    prisma.customer.count({ where: { status: "ACTIVE" } }),
    prisma.inventory.findMany({
      where: { quantityOnHand: { lte: 5 } },
      take: 10,
      orderBy: { quantityOnHand: "asc" },
      include: {
        variant: {
          include: { product: { select: { id: true, title: true, slug: true } } },
        },
      },
    }),
    prisma.order.findMany({
      take: 10,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        orderNumber: true,
        customerName: true,
        customerPhone: true,
        totalAmount: true,
        orderStatus: true,
        paymentMethod: true,
        paymentStatus: true,
        createdAt: true,
      },
    }),
    prisma.order.groupBy({
      by: ["orderStatus"],
      _count: { _all: true },
    }),
    prisma.orderItem.groupBy({
      by: ["productId", "productTitle"],
      _sum: { quantity: true, lineTotal: true },
      orderBy: { _sum: { quantity: "desc" } },
      take: 8,
    }),
    prisma.auditLog.findMany({
      take: 10,
      orderBy: { createdAt: "desc" },
      include: { actorAdmin: { select: { name: true } } },
    }),
  ]);

  const recentRevenueOrders = await prisma.order.findMany({
    where: {
      createdAt: { gte: thirtyDaysAgo },
      orderStatus: { not: OrderStatus.CANCELLED },
    },
    select: { createdAt: true, totalAmount: true },
    orderBy: { createdAt: "asc" },
  });

  const dailyMap = new Map<string, { date: string; revenue: number; orders: number }>();
  for (const row of recentRevenueOrders) {
    const key = row.createdAt.toISOString().slice(0, 10);
    const prev = dailyMap.get(key) ?? { date: key, revenue: 0, orders: 0 };
    prev.revenue += Number(row.totalAmount);
    prev.orders += 1;
    dailyMap.set(key, prev);
  }

  return {
    kpis: {
      grossRevenue: Number(revenueAgg._sum.totalAmount ?? 0),
      averageOrderValue: Number(revenueAgg._avg.totalAmount ?? 0),
      totalOrders,
      pendingOrders,
      completedOrders,
      totalProducts,
      activeCustomers,
      lowStockCount: lowStockItems.length,
    },
    statusBreakdown: statusBreakdown.map((s) => ({
      status: s.orderStatus,
      count: s._count._all,
    })),
    revenueTrend: Array.from(dailyMap.values()),
    topSellingProducts: topItemsGrouped.map((t) => ({
      productId: t.productId,
      title: t.productTitle,
      unitsSold: t._sum.quantity ?? 0,
      revenue: Number(t._sum.lineTotal ?? 0),
    })),
    lowStockItems,
    recentOrders,
    recentActivities,
  };
}
