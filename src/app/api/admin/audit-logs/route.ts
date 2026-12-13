import { NextRequest } from "next/server";
import { requireAdminPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { prisma } from "@/lib/db/prisma";
import { handleApiError, ok } from "@/lib/utils/api-response";
import { parsePagination } from "@/lib/utils/sanitize";

export async function GET(request: NextRequest) {
  try {
    await requireAdminPermission([PERMISSIONS.SETTINGS_READ, PERMISSIONS.USERS_READ]);
    const { page, limit, skip } = parsePagination(request.nextUrl.searchParams, 30, 100);

    const [items, total] = await Promise.all([
      prisma.auditLog.findMany({
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
        include: {
          actorAdmin: { select: { id: true, name: true } },
        },
      }),
      prisma.auditLog.count(),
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
