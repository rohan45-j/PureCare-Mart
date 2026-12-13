import { z } from "zod";
import { enforceSameOrigin } from "@/lib/auth/origin";
import { requireAdminPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { prisma } from "@/lib/db/prisma";
import { handleApiError, ok } from "@/lib/utils/api-response";
import { NotFoundError } from "@/lib/utils/errors";
import { getClientIp } from "@/lib/utils/rate-limit";
import { slugify } from "@/lib/utils/sanitize";
import { recordAuditLog } from "@/services/audit.service";
import { CACHE_TAGS, invalidateStorefrontCache } from "@/lib/cache/storefront-cache";

const patchSectionSchema = z.object({
  title: z.string().trim().min(2).max(120).optional(),
  slug: z.string().trim().min(2).max(120).optional(),
  subtitle: z.string().trim().max(255).optional().nullable(),
  hasCountdown: z.boolean().optional(),
  countdownEndsAt: z.string().datetime().optional().nullable(),
  sortOrder: z.coerce.number().int().min(0).optional(),
  maxItems: z.coerce.number().int().min(1).max(30).optional(),
  isActive: z.boolean().optional(),
  productIds: z.array(z.string().min(1)).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    enforceSameOrigin(request);
    const admin = await requireAdminPermission(PERMISSIONS.CMS_WRITE);
    const { id } = await context.params;
    const body = await request.json();
    const parsed = patchSectionSchema.parse(body);

    const existing = await prisma.homepageSection.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError("Homepage section not found");

    const updated = await prisma.$transaction(async (tx) => {
      if (parsed.productIds) {
        await tx.homepageSectionProduct.deleteMany({
          where: { sectionId: id },
        });
        await tx.homepageSectionProduct.createMany({
          data: parsed.productIds.map((productId, idx) => ({
            sectionId: id,
            productId,
            sortOrder: idx,
          })),
        });
      }

      return tx.homepageSection.update({
        where: { id },
        data: {
          ...(parsed.title ? { title: parsed.title } : {}),
          ...(parsed.slug ? { slug: slugify(parsed.slug) } : {}),
          ...(parsed.subtitle !== undefined ? { subtitle: parsed.subtitle } : {}),
          ...(parsed.hasCountdown !== undefined
            ? { hasCountdown: parsed.hasCountdown }
            : {}),
          ...(parsed.countdownEndsAt !== undefined
            ? {
                countdownEndsAt: parsed.countdownEndsAt
                  ? new Date(parsed.countdownEndsAt)
                  : null,
              }
            : {}),
          ...(parsed.sortOrder !== undefined ? { sortOrder: parsed.sortOrder } : {}),
          ...(parsed.maxItems !== undefined ? { maxItems: parsed.maxItems } : {}),
          ...(parsed.isActive !== undefined ? { isActive: parsed.isActive } : {}),
        },
        include: {
          products: {
            orderBy: { sortOrder: "asc" },
            include: {
              product: { select: { id: true, title: true, slug: true } },
            },
          },
        },
      });
    });

    await recordAuditLog({
      actorAdminId: admin.adminId,
      actorEmail: admin.email,
      action: "HOMEPAGE_SECTION_UPDATED",
      entityType: "HomepageSection",
      entityId: id,
      afterData: { title: updated.title, isActive: updated.isActive },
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

    const existing = await prisma.homepageSection.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError("Homepage section not found");

    await prisma.homepageSection.delete({ where: { id } });

    await recordAuditLog({
      actorAdminId: admin.adminId,
      actorEmail: admin.email,
      action: "HOMEPAGE_SECTION_DELETED",
      entityType: "HomepageSection",
      entityId: id,
      beforeData: { title: existing.title },
      ipAddress: getClientIp(request),
    });

    invalidateStorefrontCache([CACHE_TAGS.HOME], ["/"]);
    return ok({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
