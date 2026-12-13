import { NextRequest } from "next/server";
import { requireAdminPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { prisma } from "@/lib/db/prisma";
import { handleApiError, ok } from "@/lib/utils/api-response";
import { parsePagination } from "@/lib/utils/sanitize";

export async function GET(request: NextRequest) {
  try {
    await requireAdminPermission(PERMISSIONS.INVENTORY_READ);
    const sp = request.nextUrl.searchParams;
    const { page, limit, skip } = parsePagination(sp, 25, 100);
    const filter = sp.get("filter"); // low | out

    const where =
      filter === "out"
        ? { quantityOnHand: { lte: 0 } }
        : filter === "low"
          ? { quantityOnHand: { lte: 5 } }
          : {};

    const [items, total] = await Promise.all([
      prisma.inventory.findMany({
        where,
        skip,
        take: limit,
        orderBy: { quantityOnHand: "asc" },
        include: {
          variant: {
            include: {
              product: { select: { id: true, title: true, slug: true } },
            },
          },
          transactions: {
            orderBy: { createdAt: "desc" },
            take: 5,
          },
        },
      }),
      prisma.inventory.count({ where }),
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
