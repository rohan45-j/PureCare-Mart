import { NextRequest } from "next/server";
import { OrderStatus, Prisma } from "@prisma/client";
import { requireAdminPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { prisma } from "@/lib/db/prisma";
import { handleApiError, ok } from "@/lib/utils/api-response";
import { parsePagination } from "@/lib/utils/sanitize";

export async function GET(request: NextRequest) {
  try {
    await requireAdminPermission(PERMISSIONS.ORDERS_READ);
    const sp = request.nextUrl.searchParams;
    const { page, limit, skip } = parsePagination(sp, 20, 100);
    const q = sp.get("q")?.trim();
    const statusParam = sp.get("status")?.trim();

    const where: Prisma.OrderWhereInput = {
      ...(statusParam && statusParam in OrderStatus
        ? { orderStatus: statusParam as OrderStatus }
        : {}),
      ...(q
        ? {
            OR: [
              { orderNumber: { contains: q, mode: "insensitive" } },
              { customerPhone: { contains: q, mode: "insensitive" } },
              { customerName: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      prisma.order.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
        include: {
          items: {
            include: {
              product: {
                select: {
                  slug: true,
                  images: {
                    orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }],
                    take: 1,
                    select: { url: true },
                  },
                },
              },
            },
          },
          payments: true,
        },
      }),
      prisma.order.count({ where }),
    ]);

    return ok(items, 200, {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
