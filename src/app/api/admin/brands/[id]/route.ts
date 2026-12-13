import { enforceSameOrigin } from "@/lib/auth/origin";
import { requireAdminPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { prisma } from "@/lib/db/prisma";
import { handleApiError, ok } from "@/lib/utils/api-response";
import { NotFoundError } from "@/lib/utils/errors";
import { getClientIp } from "@/lib/utils/rate-limit";
import { slugify } from "@/lib/utils/sanitize";
import { brandInputSchema } from "@/lib/validators/catalog";
import { recordAuditLog } from "@/services/audit.service";
import { CACHE_TAGS, invalidateStorefrontCache } from "@/lib/cache/storefront-cache";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    enforceSameOrigin(request);
    const admin = await requireAdminPermission(PERMISSIONS.BRANDS_WRITE);
    const { id } = await context.params;
    const body = await request.json();
    const parsed = brandInputSchema.partial().parse(body);

    const existing = await prisma.brand.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError("Brand not found");

    const updated = await prisma.brand.update({
      where: { id },
      data: {
        ...(parsed.name ? { name: parsed.name } : {}),
        ...(parsed.slug ? { slug: slugify(parsed.slug) } : {}),
        ...(parsed.logoUrl !== undefined
          ? { logoUrl: parsed.logoUrl || null }
          : {}),
        ...(parsed.description !== undefined
          ? { description: parsed.description }
          : {}),
        ...(parsed.sortOrder !== undefined ? { sortOrder: parsed.sortOrder } : {}),
        ...(parsed.isActive !== undefined ? { isActive: parsed.isActive } : {}),
        ...(parsed.isFeatured !== undefined
          ? { isFeatured: parsed.isFeatured }
          : {}),
      },
    });

    await recordAuditLog({
      actorAdminId: admin.adminId,
      actorEmail: admin.email,
      action: "BRAND_UPDATED",
      entityType: "Brand",
      entityId: id,
      beforeData: existing,
      afterData: updated,
      ipAddress: getClientIp(request),
    });

    invalidateStorefrontCache([CACHE_TAGS.BRANDS, CACHE_TAGS.HOME], ["/", "/products"]);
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
    const admin = await requireAdminPermission(PERMISSIONS.BRANDS_DELETE);
    const { id } = await context.params;

    const existing = await prisma.brand.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError("Brand not found");

    await prisma.brand.delete({ where: { id } });

    await recordAuditLog({
      actorAdminId: admin.adminId,
      actorEmail: admin.email,
      action: "BRAND_DELETED",
      entityType: "Brand",
      entityId: id,
      beforeData: existing,
      ipAddress: getClientIp(request),
    });

    invalidateStorefrontCache([CACHE_TAGS.BRANDS, CACHE_TAGS.HOME], ["/", "/products"]);
    return ok({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
