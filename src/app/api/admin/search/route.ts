import { NextRequest } from "next/server";
import { requireAdminAuth } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { prisma } from "@/lib/db/prisma";
import { handleApiError, ok } from "@/lib/utils/api-response";

export async function GET(request: NextRequest) {
  try {
    const admin = await requireAdminAuth();
    const q = request.nextUrl.searchParams.get("q")?.trim() ?? "";

    if (q.length < 2) {
      return ok({ products: [], orders: [], customers: [] });
    }

    const isSuper = admin.roleSlug === "super-admin";
    const canProducts = isSuper || admin.permissions.has(PERMISSIONS.PRODUCTS_READ);
    const canOrders = isSuper || admin.permissions.has(PERMISSIONS.ORDERS_READ);
    const canCustomers = isSuper || admin.permissions.has(PERMISSIONS.CUSTOMERS_READ);

    const [products, orders, customers] = await Promise.all([
      canProducts
        ? prisma.product.findMany({
            where: {
              OR: [
                { title: { contains: q, mode: "insensitive" } },
                { slug: { contains: q, mode: "insensitive" } },
              ],
            },
            take: 5,
            select: { id: true, title: true, slug: true, baseSalePrice: true },
          })
        : Promise.resolve([]),
      canOrders
        ? prisma.order.findMany({
            where: {
              OR: [
                { orderNumber: { contains: q, mode: "insensitive" } },
                { customerPhone: { contains: q, mode: "insensitive" } },
                { customerName: { contains: q, mode: "insensitive" } },
              ],
            },
            take: 5,
            select: {
              id: true,
              orderNumber: true,
              customerName: true,
              orderStatus: true,
              totalAmount: true,
            },
          })
        : Promise.resolve([]),
      canCustomers
        ? prisma.customer.findMany({
            where: {
              OR: [
                { name: { contains: q, mode: "insensitive" } },
                { phone: { contains: q, mode: "insensitive" } },
                { email: { contains: q, mode: "insensitive" } },
              ],
            },
            take: 5,
            select: { id: true, name: true, phone: true, email: true },
          })
        : Promise.resolve([]),
    ]);

    return ok({ products, orders, customers });
  } catch (error) {
    return handleApiError(error);
  }
}
