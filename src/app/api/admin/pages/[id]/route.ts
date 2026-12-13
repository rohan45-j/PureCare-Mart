import { enforceSameOrigin } from "@/lib/auth/origin";
import { requireAdminPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { prisma } from "@/lib/db/prisma";
import { handleApiError, ok } from "@/lib/utils/api-response";
import { NotFoundError } from "@/lib/utils/errors";
import { getClientIp } from "@/lib/utils/rate-limit";
import { sanitizeRichHtml, slugify } from "@/lib/utils/sanitize";
import { pageInputSchema } from "@/lib/validators/cms";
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
    const parsed = pageInputSchema.partial().parse(body);

    const existing = await prisma.page.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError("Page not found");

    const updated = await prisma.page.update({
      where: { id },
      data: {
        ...(parsed.title ? { title: parsed.title } : {}),
        ...(parsed.slug ? { slug: slugify(parsed.slug) } : {}),
        ...(parsed.contentHtml
          ? { contentHtml: sanitizeRichHtml(parsed.contentHtml) }
          : {}),
        ...(parsed.metaTitle !== undefined
          ? { metaTitle: parsed.metaTitle }
          : {}),
        ...(parsed.metaDescription !== undefined
          ? { metaDescription: parsed.metaDescription }
          : {}),
        ...(parsed.isPublished !== undefined
          ? { isPublished: parsed.isPublished }
          : {}),
        updatedByAdminId: admin.adminId,
      },
    });

    await recordAuditLog({
      actorAdminId: admin.adminId,
      actorEmail: admin.email,
      action: "PAGE_UPDATED",
      entityType: "Page",
      entityId: id,
      afterData: { title: updated.title, slug: updated.slug },
      ipAddress: getClientIp(request),
    });

    invalidateStorefrontCache([CACHE_TAGS.PAGES], ["/", `/pages/${updated.slug}`, `/${updated.slug}`]);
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

    const existing = await prisma.page.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError("Page not found");

    await prisma.page.delete({ where: { id } });

    await recordAuditLog({
      actorAdminId: admin.adminId,
      actorEmail: admin.email,
      action: "PAGE_DELETED",
      entityType: "Page",
      entityId: id,
      beforeData: { title: existing.title, slug: existing.slug },
      ipAddress: getClientIp(request),
    });

    invalidateStorefrontCache([CACHE_TAGS.PAGES], ["/", `/pages/${existing.slug}`, `/${existing.slug}`]);
    return ok({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
