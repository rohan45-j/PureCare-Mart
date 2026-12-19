import { z } from "zod";
import { enforceSameOrigin } from "@/lib/auth/origin";
import { requireAdminPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { prisma } from "@/lib/db/prisma";
import { handleApiError, ok } from "@/lib/utils/api-response";
import { NotFoundError } from "@/lib/utils/errors";
import { getClientIp } from "@/lib/utils/rate-limit";
import {
  shippingMethodInputSchema,
  shippingZoneInputSchema,
} from "@/lib/validators/commerce";
import { recordAuditLog } from "@/services/audit.service";
import { toDecimal } from "@/services/coupon.service";
import { CACHE_TAGS, invalidateStorefrontCache } from "@/lib/cache/storefront-cache";

const shippingPatchSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("zone"), data: shippingZoneInputSchema.partial() }),
  z.object({ kind: z.literal("method"), data: shippingMethodInputSchema.partial() }),
]);

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    enforceSameOrigin(request);
    const admin = await requireAdminPermission(PERMISSIONS.SHIPPING_WRITE);
    const { id } = await context.params;
    const body = await request.json();
    const parsed = shippingPatchSchema.parse(body);

    if (parsed.kind === "zone") {
      const d = parsed.data;
      const existing = await prisma.shippingZone.findUnique({ where: { id } });
      if (!existing) throw new NotFoundError("Shipping zone not found");

      const zone = await prisma.$transaction(async (tx) => {
        if (d.isDefault) {
          await tx.shippingZone.updateMany({
            where: { id: { not: id }, isDefault: true },
            data: { isDefault: false },
          });
        }
        return tx.shippingZone.update({
          where: { id },
          data: d,
        });
      });

      await recordAuditLog({
        actorAdminId: admin.adminId,
        actorEmail: admin.email,
        action: "SHIPPING_ZONE_UPDATED",
        entityType: "ShippingZone",
        entityId: id,
        beforeData: existing,
        afterData: zone,
        ipAddress: getClientIp(request),
      });

      invalidateStorefrontCache([CACHE_TAGS.BOOTSTRAP], ["/", "/checkout", "/cart"]);
      return ok(zone);
    }

    const d = parsed.data;
    const existing = await prisma.shippingMethod.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError("Shipping method not found");

    const method = await prisma.$transaction(async (tx) => {
      if (d.isDefault) {
        await tx.shippingMethod.updateMany({
          where: {
            shippingZoneId: d.shippingZoneId ?? existing.shippingZoneId,
            id: { not: id },
            isDefault: true,
          },
          data: { isDefault: false },
        });
      }

      return tx.shippingMethod.update({
        where: { id },
        data: {
          ...(d.shippingZoneId ? { shippingZoneId: d.shippingZoneId } : {}),
          ...(d.name ? { name: d.name } : {}),
          ...(d.code ? { code: d.code } : {}),
          ...(d.fee !== undefined ? { fee: toDecimal(d.fee) } : {}),
          ...(d.baseWeightGrams !== undefined
            ? { baseWeightGrams: d.baseWeightGrams }
            : {}),
          ...(d.weightStepGrams !== undefined
            ? { weightStepGrams: d.weightStepGrams }
            : {}),
          ...(d.extraWeightFee !== undefined
            ? { extraWeightFee: toDecimal(d.extraWeightFee) }
            : {}),
          ...(d.maxWeightGrams !== undefined
            ? { maxWeightGrams: d.maxWeightGrams ?? null }
            : {}),
          ...(d.freeShippingMin !== undefined
            ? {
                freeShippingMin:
                  d.freeShippingMin != null ? toDecimal(d.freeShippingMin) : null,
              }
            : {}),
          ...(d.estimatedDays !== undefined
            ? { estimatedDays: d.estimatedDays }
            : {}),
          ...(d.isDefault !== undefined ? { isDefault: d.isDefault } : {}),
          ...(d.isActive !== undefined ? { isActive: d.isActive } : {}),
          ...(d.sortOrder !== undefined ? { sortOrder: d.sortOrder } : {}),
        },
      });
    });

    await recordAuditLog({
      actorAdminId: admin.adminId,
      actorEmail: admin.email,
      action: "SHIPPING_METHOD_UPDATED",
      entityType: "ShippingMethod",
      entityId: id,
      beforeData: existing,
      afterData: method,
      ipAddress: getClientIp(request),
    });

    invalidateStorefrontCache([CACHE_TAGS.BOOTSTRAP], ["/", "/checkout", "/cart"]);
    return ok(method);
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
    const admin = await requireAdminPermission(PERMISSIONS.SHIPPING_WRITE);
    const { id } = await context.params;
    const url = new URL(request.url);
    const kind = url.searchParams.get("kind") ?? "method";

    if (kind === "zone") {
      await prisma.shippingZone.delete({ where: { id } });
    } else {
      await prisma.shippingMethod.delete({ where: { id } });
    }

    await recordAuditLog({
      actorAdminId: admin.adminId,
      actorEmail: admin.email,
      action: kind === "zone" ? "SHIPPING_ZONE_DELETED" : "SHIPPING_METHOD_DELETED",
      entityType: kind === "zone" ? "ShippingZone" : "ShippingMethod",
      entityId: id,
      ipAddress: getClientIp(request),
    });

    invalidateStorefrontCache([CACHE_TAGS.BOOTSTRAP], ["/", "/checkout", "/cart"]);
    return ok({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
