import { MenuLocation } from "@prisma/client";
import { z } from "zod";
import { enforceSameOrigin } from "@/lib/auth/origin";
import { requireAdminPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { prisma } from "@/lib/db/prisma";
import { CACHE_TAGS, invalidateStorefrontCache } from "@/lib/cache/storefront-cache";
import { created, handleApiError, ok } from "@/lib/utils/api-response";
import { safeHrefSchema } from "@/lib/validators/cms";

export async function GET() {
  try {
    await requireAdminPermission(PERMISSIONS.CMS_READ);
    const menus = await prisma.navigationMenu.findMany({
      orderBy: [{ location: "asc" }, { sortOrder: "asc" }],
    });
    return ok(menus);
  } catch (error) {
    return handleApiError(error);
  }
}

const menuSchema = z.object({
  location: z.enum(["HEADER", "FOOTER_QUICK", "FOOTER_USEFUL", "MOBILE_DRAWER"]),
  label: z.string().trim().min(1).max(80),
  href: safeHrefSchema.refine((v) => v.length > 0, "URL is required"),
  parentId: z.string().optional().nullable(),
  sortOrder: z.coerce.number().int().min(0).default(0),
  openInNewTab: z.boolean().default(false),
  isActive: z.boolean().default(true),
});

export async function POST(request: Request) {
  try {
    enforceSameOrigin(request);
    await requireAdminPermission(PERMISSIONS.CMS_WRITE);
    const body = await request.json();
    const parsed = menuSchema.parse(body);

    const item = await prisma.navigationMenu.create({
      data: {
        location: parsed.location as MenuLocation,
        label: parsed.label,
        href: parsed.href,
        parentId: parsed.parentId ?? null,
        sortOrder: parsed.sortOrder,
        openInNewTab: parsed.openInNewTab,
        isActive: parsed.isActive,
      },
    });
    invalidateStorefrontCache([CACHE_TAGS.BOOTSTRAP], ["/"]);
    return created(item);
  } catch (error) {
    return handleApiError(error);
  }
}
