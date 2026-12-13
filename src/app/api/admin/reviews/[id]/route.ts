import { ReviewStatus } from "@prisma/client";
import { enforceSameOrigin } from "@/lib/auth/origin";
import { requireAdminPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { prisma } from "@/lib/db/prisma";
import { handleApiError, ok } from "@/lib/utils/api-response";
import { NotFoundError } from "@/lib/utils/errors";
import { getClientIp } from "@/lib/utils/rate-limit";
import { recordAuditLog } from "@/services/audit.service";

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    enforceSameOrigin(request);
    const admin = await requireAdminPermission(PERMISSIONS.REVIEWS_DELETE);
    const { id } = await context.params;

    const existing = await prisma.review.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError("Review not found");

    await prisma.$transaction(async (tx) => {
      await tx.review.delete({ where: { id } });
      const stats = await tx.review.aggregate({
        where: { productId: existing.productId, status: ReviewStatus.APPROVED },
        _avg: { rating: true },
        _count: { _all: true },
      });
      await tx.product.update({
        where: { id: existing.productId },
        data: {
          ratingAvg: stats._avg.rating ?? 0,
          reviewCount: stats._count._all,
        },
      });
    });

    await recordAuditLog({
      actorAdminId: admin.adminId,
      actorEmail: admin.email,
      action: "REVIEW_DELETED",
      entityType: "Review",
      entityId: id,
      beforeData: { authorName: existing.authorName, rating: existing.rating },
      ipAddress: getClientIp(request),
    });

    return ok({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
