import { DiscountType } from "@prisma/client";
import { enforceSameOrigin } from "@/lib/auth/origin";
import { requireAdminPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { prisma } from "@/lib/db/prisma";
import { handleApiError, ok } from "@/lib/utils/api-response";
import { NotFoundError } from "@/lib/utils/errors";
import { getClientIp } from "@/lib/utils/rate-limit";
import { couponInputSchema } from "@/lib/validators/commerce";
import { recordAuditLog } from "@/services/audit.service";
import { toDecimal } from "@/services/coupon.service";
import { CACHE_TAGS, invalidateStorefrontCache } from "@/lib/cache/storefront-cache";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    enforceSameOrigin(request);
    const admin = await requireAdminPermission(PERMISSIONS.COUPONS_WRITE);
    const { id } = await context.params;
    const body = await request.json();
    const parsed = couponInputSchema.partial().parse(body);

    const existing = await prisma.coupon.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError("Coupon not found");

    const updated = await prisma.coupon.update({
      where: { id },
      data: {
        ...(parsed.code ? { code: parsed.code } : {}),
        ...(parsed.description !== undefined
          ? { description: parsed.description }
          : {}),
        ...(parsed.discountType
          ? { discountType: parsed.discountType as DiscountType }
          : {}),
        ...(parsed.discountValue !== undefined
          ? { discountValue: toDecimal(parsed.discountValue) }
          : {}),
        ...(parsed.minOrderAmount !== undefined
          ? {
              minOrderAmount:
                parsed.minOrderAmount != null
                  ? toDecimal(parsed.minOrderAmount)
                  : null,
            }
          : {}),
        ...(parsed.maxDiscountAmount !== undefined
          ? {
              maxDiscountAmount:
                parsed.maxDiscountAmount != null
                  ? toDecimal(parsed.maxDiscountAmount)
                  : null,
            }
          : {}),
        ...(parsed.usageLimit !== undefined
          ? { usageLimit: parsed.usageLimit }
          : {}),
        ...(parsed.isActive !== undefined ? { isActive: parsed.isActive } : {}),
      },
    });

    await recordAuditLog({
      actorAdminId: admin.adminId,
      actorEmail: admin.email,
      action: "COUPON_UPDATED",
      entityType: "Coupon",
      entityId: id,
      beforeData: existing,
      afterData: updated,
      ipAddress: getClientIp(request),
    });

    invalidateStorefrontCache([CACHE_TAGS.HOME], ["/"]);
    return ok(updated);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    enforceSameOrigin(request);
    const admin = await requireAdminPermission(PERMISSIONS.COUPONS_DELETE);
    const { id } = await context.params;

    const existing = await prisma.coupon.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError("Coupon not found");

    await prisma.coupon.delete({ where: { id } });

    await recordAuditLog({
      actorAdminId: admin.adminId,
      actorEmail: admin.email,
      action: "COUPON_DELETED",
      entityType: "Coupon",
      entityId: id,
      beforeData: existing,
      ipAddress: getClientIp(request),
    });

    invalidateStorefrontCache([CACHE_TAGS.HOME], ["/"]);
    return ok({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
