import { z } from "zod";
import { enforceSameOrigin } from "@/lib/auth/origin";
import { requireAdminPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { prisma } from "@/lib/db/prisma";
import { created, handleApiError, ok } from "@/lib/utils/api-response";
import { getClientIp } from "@/lib/utils/rate-limit";
import {
  shippingMethodInputSchema,
  shippingZoneInputSchema,
} from "@/lib/validators/commerce";
import { recordAuditLog } from "@/services/audit.service";
import { toDecimal } from "@/services/coupon.service";
import { CACHE_TAGS, invalidateStorefrontCache } from "@/lib/cache/storefront-cache";

export async function GET() {
  try {
    await requireAdminPermission(PERMISSIONS.SHIPPING_READ);
    const zones = await prisma.shippingZone.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: {
        methods: { orderBy: [{ sortOrder: "asc" }, { name: "asc" }] },
      },
    });
    return ok(zones);
  } catch (error) {
    return handleApiError(error);
  }
}

const shippingCreateSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("zone"), data: shippingZoneInputSchema }),
  z.object({ kind: z.literal("method"), data: shippingMethodInputSchema }),
]);

export async function POST(request: Request) {
  try {
    enforceSameOrigin(request);
    const admin = await requireAdminPermission(PERMISSIONS.SHIPPING_WRITE);
    const body = await request.json();
    const parsed = shippingCreateSchema.parse(body);

    if (parsed.kind === "zone") {
      const zone = await prisma.shippingZone.create({
        data: parsed.data,
      });
      await recordAuditLog({
        actorAdminId: admin.adminId,
        actorEmail: admin.email,
        action: "SHIPPING_ZONE_CREATED",
        entityType: "ShippingZone",
        entityId: zone.id,
        afterData: zone,
        ipAddress: getClientIp(request),
      });
      invalidateStorefrontCache([CACHE_TAGS.BOOTSTRAP], ["/", "/checkout", "/cart"]);
      return created(zone);
    }

    const method = await prisma.shippingMethod.create({
      data: {
        shippingZoneId: parsed.data.shippingZoneId,
        name: parsed.data.name,
        code: parsed.data.code,
        fee: toDecimal(parsed.data.fee),
        baseWeightGrams: parsed.data.baseWeightGrams,
        weightStepGrams: parsed.data.weightStepGrams,
        extraWeightFee: toDecimal(parsed.data.extraWeightFee),
        maxWeightGrams: parsed.data.maxWeightGrams ?? null,
        freeShippingMin:
          parsed.data.freeShippingMin != null
            ? toDecimal(parsed.data.freeShippingMin)
            : null,
        estimatedDays: parsed.data.estimatedDays ?? null,
        isDefault: parsed.data.isDefault,
        isActive: parsed.data.isActive,
        sortOrder: parsed.data.sortOrder,
      },
    });

    await recordAuditLog({
      actorAdminId: admin.adminId,
      actorEmail: admin.email,
      action: "SHIPPING_METHOD_CREATED",
      entityType: "ShippingMethod",
      entityId: method.id,
      afterData: method,
      ipAddress: getClientIp(request),
    });

    invalidateStorefrontCache([CACHE_TAGS.BOOTSTRAP], ["/", "/checkout", "/cart"]);
    return created(method);
  } catch (error) {
    return handleApiError(error);
  }
}
