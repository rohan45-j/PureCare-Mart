import { DiscountType } from "@prisma/client";
import { enforceSameOrigin } from "@/lib/auth/origin";
import { requireAdminPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { prisma } from "@/lib/db/prisma";
import { created, handleApiError, ok } from "@/lib/utils/api-response";
import { getClientIp } from "@/lib/utils/rate-limit";
import { couponInputSchema } from "@/lib/validators/commerce";
import { recordAuditLog } from "@/services/audit.service";
import { toDecimal } from "@/services/coupon.service";
import { CACHE_TAGS, invalidateStorefrontCache } from "@/lib/cache/storefront-cache";

export async function GET() {
  try {
    await requireAdminPermission(PERMISSIONS.COUPONS_READ);
    const coupons = await prisma.coupon.findMany({
      orderBy: { createdAt: "desc" },
    });
    return ok(coupons);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    enforceSameOrigin(request);
    const admin = await requireAdminPermission(PERMISSIONS.COUPONS_WRITE);
    const body = await request.json();
    const parsed = couponInputSchema.parse(body);

    const coupon = await prisma.coupon.create({
      data: {
        code: parsed.code,
        description: parsed.description ?? null,
        discountType: parsed.discountType as DiscountType,
        discountValue: toDecimal(parsed.discountValue),
        minOrderAmount:
          parsed.minOrderAmount != null ? toDecimal(parsed.minOrderAmount) : null,
        maxDiscountAmount:
          parsed.maxDiscountAmount != null
            ? toDecimal(parsed.maxDiscountAmount)
            : null,
        usageLimit: parsed.usageLimit ?? null,
        perCustomerLimit: parsed.perCustomerLimit ?? null,
        startsAt: parsed.startsAt ? new Date(parsed.startsAt) : null,
        endsAt: parsed.endsAt ? new Date(parsed.endsAt) : null,
        isActive: parsed.isActive,
      },
    });

    await recordAuditLog({
      actorAdminId: admin.adminId,
      actorEmail: admin.email,
      action: "COUPON_CREATED",
      entityType: "Coupon",
      entityId: coupon.id,
      afterData: coupon,
      ipAddress: getClientIp(request),
    });

    invalidateStorefrontCache([CACHE_TAGS.HOME], ["/"]);
    return created(coupon);
  } catch (error) {
    return handleApiError(error);
  }
}
