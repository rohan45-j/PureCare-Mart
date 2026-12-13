import { NextRequest } from "next/server";
import { ReviewStatus } from "@prisma/client";
import { z } from "zod";
import { enforceSameOrigin } from "@/lib/auth/origin";
import { requireAdminPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { prisma } from "@/lib/db/prisma";
import { handleApiError, ok } from "@/lib/utils/api-response";
import { parsePagination } from "@/lib/utils/sanitize";

export async function GET(request: NextRequest) {
  try {
    await requireAdminPermission(PERMISSIONS.REVIEWS_READ);
    const sp = request.nextUrl.searchParams;
    const { page, limit, skip } = parsePagination(sp, 20, 100);
    const statusParam = sp.get("status");

    const where =
      statusParam && statusParam in ReviewStatus
        ? { status: statusParam as ReviewStatus }
        : {};

    const [items, total] = await Promise.all([
      prisma.review.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
        include: {
          product: { select: { id: true, title: true, slug: true } },
        },
      }),
      prisma.review.count({ where }),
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

const moderateSchema = z.object({
  reviewId: z.string().min(1),
  status: z.enum(["PENDING", "APPROVED", "REJECTED"]),
  adminReply: z.string().trim().max(500).optional().nullable(),
});

export async function PATCH(request: Request) {
  try {
    enforceSameOrigin(request);
    await requireAdminPermission(PERMISSIONS.REVIEWS_WRITE);
    const body = await request.json();
    const parsed = moderateSchema.parse(body);

    const updated = await prisma.$transaction(async (tx) => {
      const rev = await tx.review.update({
        where: { id: parsed.reviewId },
        data: {
          status: parsed.status as ReviewStatus,
          ...(parsed.adminReply !== undefined
            ? { adminReply: parsed.adminReply }
            : {}),
        },
      });

      const stats = await tx.review.aggregate({
        where: { productId: rev.productId, status: ReviewStatus.APPROVED },
        _avg: { rating: true },
        _count: { _all: true },
      });

      await tx.product.update({
        where: { id: rev.productId },
        data: {
          ratingAvg: stats._avg.rating ?? 0,
          reviewCount: stats._count._all,
        },
      });

      return rev;
    });

    return ok(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
