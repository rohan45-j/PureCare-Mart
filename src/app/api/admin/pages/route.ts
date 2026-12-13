import { enforceSameOrigin } from "@/lib/auth/origin";
import { requireAdminPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { prisma } from "@/lib/db/prisma";
import { created, handleApiError, ok } from "@/lib/utils/api-response";
import { getClientIp } from "@/lib/utils/rate-limit";
import { sanitizeRichHtml, slugify } from "@/lib/utils/sanitize";
import { pageInputSchema } from "@/lib/validators/cms";
import { recordAuditLog } from "@/services/audit.service";
import { CACHE_TAGS, invalidateStorefrontCache } from "@/lib/cache/storefront-cache";

export async function GET() {
  try {
    await requireAdminPermission(PERMISSIONS.CMS_READ);
    const pages = await prisma.page.findMany({ orderBy: { title: "asc" } });
    return ok(pages);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    enforceSameOrigin(request);
    const admin = await requireAdminPermission(PERMISSIONS.CMS_WRITE);
    const body = await request.json();
    const parsed = pageInputSchema.parse(body);

    const page = await prisma.page.create({
      data: {
        title: parsed.title,
        slug: slugify(parsed.slug || parsed.title),
        contentHtml: sanitizeRichHtml(parsed.contentHtml),
        metaTitle: parsed.metaTitle ?? null,
        metaDescription: parsed.metaDescription ?? null,
        isPublished: parsed.isPublished,
        updatedByAdminId: admin.adminId,
      },
    });

    await recordAuditLog({
      actorAdminId: admin.adminId,
      actorEmail: admin.email,
      action: "PAGE_CREATED",
      entityType: "Page",
      entityId: page.id,
      afterData: { title: page.title, slug: page.slug },
      ipAddress: getClientIp(request),
    });

    invalidateStorefrontCache([CACHE_TAGS.PAGES], ["/", `/pages/${page.slug}`, `/${page.slug}`]);
    return created(page);
  } catch (error) {
    return handleApiError(error);
  }
}
