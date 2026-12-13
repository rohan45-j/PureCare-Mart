import { MenuLocation } from "@prisma/client";
import { z } from "zod";
import { enforceSameOrigin } from "@/lib/auth/origin";
import { requireAdminPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { prisma } from "@/lib/db/prisma";
import { CACHE_TAGS, invalidateStorefrontCache } from "@/lib/cache/storefront-cache";
import { handleApiError, ok } from "@/lib/utils/api-response";
import { NotFoundError } from "@/lib/utils/errors";
import { safeHrefSchema } from "@/lib/validators/cms";

const menuPatchSchema = z.object({
  location: z
    .enum(["HEADER", "FOOTER_QUICK", "FOOTER_USEFUL", "MOBILE_DRAWER"])
    .optional(),
  label: z.string().trim().min(1).max(80).optional(),
  href: safeHrefSchema.optional(),
  parentId: z.string().optional().nullable(),
  sortOrder: z.coerce.number().int().min(0).optional(),
  openInNewTab: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    enforceSameOrigin(request);
    await requireAdminPermission(PERMISSIONS.CMS_WRITE);
    const { id } = await context.params;
    const body = await request.json();
    const parsed = menuPatchSchema.parse(body);

    const existing = await prisma.navigationMenu.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError("Menu item not found");

    const updated = await prisma.navigationMenu.update({
      where: { id },
      data: {
        ...(parsed.location
          ? { location: parsed.location as MenuLocation }
          : {}),
        ...(parsed.label ? { label: parsed.label } : {}),
        ...(parsed.href ? { href: parsed.href } : {}),
        ...(parsed.parentId !== undefined ? { parentId: parsed.parentId } : {}),
        ...(parsed.sortOrder !== undefined ? { sortOrder: parsed.sortOrder } : {}),
        ...(parsed.openInNewTab !== undefined
          ? { openInNewTab: parsed.openInNewTab }
          : {}),
        ...(parsed.isActive !== undefined ? { isActive: parsed.isActive } : {}),
      },
    });

    invalidateStorefrontCache([CACHE_TAGS.BOOTSTRAP], ["/"]);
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
    await requireAdminPermission(PERMISSIONS.CMS_WRITE);
    const { id } = await context.params;

    const existing = await prisma.navigationMenu.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError("Menu item not found");

    await prisma.navigationMenu.delete({ where: { id } });
    invalidateStorefrontCache([CACHE_TAGS.BOOTSTRAP], ["/"]);
    return ok({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
