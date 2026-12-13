import { NextRequest } from "next/server";
import { OrderStatus } from "@prisma/client";
import { requireAdminPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { prisma } from "@/lib/db/prisma";
import { handleApiError, ok } from "@/lib/utils/api-response";

export async function GET(request: NextRequest) {
  try {
    await requireAdminPermission(PERMISSIONS.REPORTS_READ);
    const sp = request.nextUrl.searchParams;
    const days = Math.min(Math.max(Number(sp.get("days") ?? "30"), 1), 365);
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const [orders, inventorySummary, topProducts, topCustomers] =
      await Promise.all([
        prisma.order.findMany({
          where: { createdAt: { gte: since } },
          select: {
            orderNumber: true,
            orderStatus: true,
            paymentMethod: true,
            paymentStatus: true,
            subtotal: true,
            productDiscount: true,
            couponDiscount: true,
            shippingFee: true,
            totalAmount: true,
            createdAt: true,
          },
          orderBy: { createdAt: "desc" },
        }),
        prisma.inventory.findMany({
          include: {
            variant: {
              select: {
                sku: true,
                title: true,
                salePrice: true,
                product: { select: { title: true } },
              },
            },
          },
          orderBy: { quantityOnHand: "asc" },
        }),
        prisma.orderItem.groupBy({
          by: ["productId", "productTitle"],
          where: { order: { createdAt: { gte: since }, orderStatus: { not: OrderStatus.CANCELLED } } },
          _sum: { quantity: true, lineTotal: true },
          orderBy: { _sum: { lineTotal: "desc" } },
          take: 15,
        }),
        prisma.customer.findMany({
          take: 15,
          include: {
            _count: { select: { orders: true } },
            orders: {
              where: { orderStatus: { not: OrderStatus.CANCELLED } },
              select: { totalAmount: true },
            },
          },
        }),
      ]);

    const nonCancelled = orders.filter(
      (o) => o.orderStatus !== OrderStatus.CANCELLED
    );
    const totalSales = nonCancelled.reduce(
      (s, o) => s + Number(o.totalAmount),
      0
    );
    const totalCoupons = nonCancelled.reduce(
      (s, o) => s + Number(o.couponDiscount),
      0
    );
    const stockValuation = inventorySummary.reduce(
      (s, inv) => s + inv.quantityOnHand * Number(inv.variant.salePrice),
      0
    );

    const monthlyMap = new Map<string, { period: string; revenue: number; orders: number }>();
    const dailyMap = new Map<string, { period: string; revenue: number; orders: number }>();
    const yearlyMap = new Map<string, { period: string; revenue: number; orders: number }>();

    for (const o of nonCancelled) {
      const iso = o.createdAt.toISOString();
      const day = iso.slice(0, 10);
      const month = iso.slice(0, 7);
      const year = iso.slice(0, 4);
      const amt = Number(o.totalAmount);

      for (const [map, key] of [
        [dailyMap, day],
        [monthlyMap, month],
        [yearlyMap, year],
      ] as const) {
        const cur = map.get(key) ?? { period: key, revenue: 0, orders: 0 };
        cur.revenue += amt;
        cur.orders += 1;
        map.set(key, cur);
      }
    }

    if (sp.get("format") === "csv") {
      const header =
        "OrderNumber,Status,PaymentMethod,PaymentStatus,Subtotal,CouponDiscount,ShippingFee,TotalAmount,CreatedAt\n";
      const rows = orders
        .map(
          (o) =>
            `${o.orderNumber},${o.orderStatus},${o.paymentMethod},${o.paymentStatus},${o.subtotal},${o.couponDiscount},${o.shippingFee},${o.totalAmount},${o.createdAt.toISOString()}`
        )
        .join("\n");

      return new Response(header + rows, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="sales-report-${days}d.csv"`,
        },
      });
    }

    return ok({
      windowDays: days,
      totalOrders: orders.length,
      completedOrActiveOrders: nonCancelled.length,
      totalSales: Math.round(totalSales * 100) / 100,
      totalCouponDiscount: Math.round(totalCoupons * 100) / 100,
      stockValuation: Math.round(stockValuation * 100) / 100,
      dailySales: Array.from(dailyMap.values()),
      monthlySales: Array.from(monthlyMap.values()),
      yearlySales: Array.from(yearlyMap.values()),
      productPerformance: topProducts.map((p) => ({
        productId: p.productId,
        title: p.productTitle,
        unitsSold: p._sum.quantity ?? 0,
        revenue: Number(p._sum.lineTotal ?? 0),
      })),
      inventoryAlerts: inventorySummary.slice(0, 15).map((inv) => ({
        sku: inv.variant.sku,
        productTitle: inv.variant.product.title,
        variantTitle: inv.variant.title,
        quantityOnHand: inv.quantityOnHand,
        lowStockThreshold: inv.lowStockThreshold,
      })),
      customerReport: topCustomers
        .map((c) => ({
          id: c.id,
          name: c.name,
          phone: c.phone,
          orderCount: c._count.orders,
          totalSpend: c.orders.reduce((s, o) => s + Number(o.totalAmount), 0),
        }))
        .sort((a, b) => b.totalSpend - a.totalSpend),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
