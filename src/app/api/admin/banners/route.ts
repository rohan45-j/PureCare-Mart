import { BannerPlacement } from "@prisma/client";
import { enforceSameOrigin } from "@/lib/auth/origin";
import { requireAdminPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { prisma } from "@/lib/db/prisma";
import { created, handleApiError, ok } from "@/lib/utils/api-response";
import { getClientIp } from "@/lib/utils/rate-limit";
import { bannerInputSchema } from "@/lib/validators/cms";
import { recordAuditLog } from "@/services/audit.service";
import { CACHE_TAGS, invalidateStorefrontCache } from "@/lib/cache/storefront-cache";

export async function GET() {
  try {
    await requireAdminPermission(PERMISSIONS.CMS_READ);
    const banners = await prisma.banner.findMany({
      orderBy: [{ placement: "asc" }, { sortOrder: "asc" }],
    });
    return ok(banners);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    enforceSameOrigin(request);
    const admin = await requireAdminPermission(PERMISSIONS.CMS_WRITE);
    const body = await request.json();
    const parsed = bannerInputSchema.parse(body);

    const banner = await prisma.banner.create({
      data: {
        title: parsed.title,
        subtitle: parsed.subtitle ?? null,
        desktopImageUrl: parsed.desktopImageUrl,
        mobileImageUrl: parsed.mobileImageUrl || null,
        targetUrl: parsed.targetUrl ?? null,
        placement: parsed.placement as BannerPlacement,
        sortOrder: parsed.sortOrder,
        startsAt: parsed.startsAt ? new Date(parsed.startsAt) : null,
        endsAt: parsed.endsAt ? new Date(parsed.endsAt) : null,
        isActive: parsed.isActive,
      },
    });

    await recordAuditLog({
      actorAdminId: admin.adminId,
      actorEmail: admin.email,
      action: "BANNER_CREATED",
      entityType: "Banner",
      entityId: banner.id,
      afterData: banner,
      ipAddress: getClientIp(request),
    });

    invalidateStorefrontCache([CACHE_TAGS.HOME], ["/"]);

    return created(banner);
  } catch (error) {
    return handleApiError(error);
  }
}
