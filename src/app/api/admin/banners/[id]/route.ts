import { BannerPlacement } from "@prisma/client";
import { enforceSameOrigin } from "@/lib/auth/origin";
import { requireAdminPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { prisma } from "@/lib/db/prisma";
import { handleApiError, ok } from "@/lib/utils/api-response";
import { NotFoundError } from "@/lib/utils/errors";
import { getClientIp } from "@/lib/utils/rate-limit";
import { bannerInputSchema } from "@/lib/validators/cms";
import { recordAuditLog } from "@/services/audit.service";
import { CACHE_TAGS, invalidateStorefrontCache } from "@/lib/cache/storefront-cache";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    enforceSameOrigin(request);
    const admin = await requireAdminPermission(PERMISSIONS.CMS_WRITE);
    const { id } = await context.params;
    const body = await request.json();
    const parsed = bannerInputSchema.partial().parse(body);

    const existing = await prisma.banner.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError("Banner not found");

    const updated = await prisma.banner.update({
      where: { id },
      data: {
        ...(parsed.title ? { title: parsed.title } : {}),
        ...(parsed.subtitle !== undefined ? { subtitle: parsed.subtitle } : {}),
        ...(parsed.desktopImageUrl
          ? { desktopImageUrl: parsed.desktopImageUrl }
          : {}),
        ...(parsed.mobileImageUrl !== undefined
          ? { mobileImageUrl: parsed.mobileImageUrl || null }
          : {}),
        ...(parsed.targetUrl !== undefined
          ? { targetUrl: parsed.targetUrl }
          : {}),
        ...(parsed.placement
          ? { placement: parsed.placement as BannerPlacement }
          : {}),
        ...(parsed.sortOrder !== undefined ? { sortOrder: parsed.sortOrder } : {}),
        ...(parsed.isActive !== undefined ? { isActive: parsed.isActive } : {}),
      },
    });

    await recordAuditLog({
      actorAdminId: admin.adminId,
      actorEmail: admin.email,
      action: "BANNER_UPDATED",
      entityType: "Banner",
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
    const admin = await requireAdminPermission(PERMISSIONS.CMS_WRITE);
    const { id } = await context.params;

    const existing = await prisma.banner.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError("Banner not found");

    await prisma.banner.delete({ where: { id } });

    await recordAuditLog({
      actorAdminId: admin.adminId,
      actorEmail: admin.email,
      action: "BANNER_DELETED",
      entityType: "Banner",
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
