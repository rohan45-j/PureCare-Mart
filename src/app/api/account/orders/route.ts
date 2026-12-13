import { NextRequest } from "next/server";
import { requireCustomerAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { handleApiError, ok } from "@/lib/utils/api-response";
import { parsePagination } from "@/lib/utils/sanitize";

export async function GET(request: NextRequest) {
  try {
    const customer = await requireCustomerAuth();
    const { page, limit, skip } = parsePagination(request.nextUrl.searchParams, 10, 50);

    const [items, total] = await Promise.all([
      prisma.order.findMany({
        where: { customerId: customer.customerId },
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
          statusHistory: { orderBy: { createdAt: "desc" } },
        },
      }),
      prisma.order.count({ where: { customerId: customer.customerId } }),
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
