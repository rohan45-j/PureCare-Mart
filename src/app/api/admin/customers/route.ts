import { NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
import { requireAdminPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { prisma } from "@/lib/db/prisma";
import { handleApiError, ok } from "@/lib/utils/api-response";
import { parsePagination } from "@/lib/utils/sanitize";

export async function GET(request: NextRequest) {
  try {
    await requireAdminPermission(PERMISSIONS.CUSTOMERS_READ);
    const sp = request.nextUrl.searchParams;
    const { page, limit, skip } = parsePagination(sp, 20, 100);
    const q = sp.get("q")?.trim();

    const where: Prisma.CustomerWhereInput = q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { phone: { contains: q, mode: "insensitive" } },
            { email: { contains: q, mode: "insensitive" } },
          ],
        }
      : {};

    const [items, total] = await Promise.all([
      prisma.customer.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
        include: {
          _count: { select: { orders: true } },
          orders: {
            where: { orderStatus: { not: "CANCELLED" } },
            select: { totalAmount: true },
          },
        },
      }),
      prisma.customer.count({ where }),
    ]);

    const mapped = items.map((c) => ({
      id: c.id,
      name: c.name,
      email: c.email,
      phone: c.phone,
      status: c.status,
      createdAt: c.createdAt,
      orderCount: c._count.orders,
      lifetimeSpend: c.orders.reduce((s, o) => s + Number(o.totalAmount), 0),
    }));

    return ok(mapped, 200, {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
