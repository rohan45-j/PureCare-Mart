import { enforceSameOrigin } from "@/lib/auth/origin";
import { requireAdminPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { prisma } from "@/lib/db/prisma";
import { created, handleApiError, ok } from "@/lib/utils/api-response";
import { getClientIp } from "@/lib/utils/rate-limit";
import { slugify } from "@/lib/utils/sanitize";
import { brandInputSchema } from "@/lib/validators/catalog";
import { recordAuditLog } from "@/services/audit.service";
import { CACHE_TAGS, invalidateStorefrontCache } from "@/lib/cache/storefront-cache";

export async function GET() {
  try {
    await requireAdminPermission(PERMISSIONS.BRANDS_READ);
    const brands = await prisma.brand.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: { _count: { select: { products: true } } },
    });
    return ok(brands);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    enforceSameOrigin(request);
    const admin = await requireAdminPermission(PERMISSIONS.BRANDS_WRITE);
    const body = await request.json();
    const parsed = brandInputSchema.parse(body);

    const slug = slugify(parsed.slug || parsed.name);
    const brand = await prisma.brand.create({
      data: {
        name: parsed.name,
        slug,
        logoUrl: parsed.logoUrl || null,
        description: parsed.description ?? null,
        sortOrder: parsed.sortOrder,
        isActive: parsed.isActive,
        isFeatured: parsed.isFeatured,
      },
    });

    await recordAuditLog({
      actorAdminId: admin.adminId,
      actorEmail: admin.email,
      action: "BRAND_CREATED",
      entityType: "Brand",
      entityId: brand.id,
      afterData: brand,
      ipAddress: getClientIp(request),
    });

    invalidateStorefrontCache([CACHE_TAGS.BRANDS, CACHE_TAGS.HOME], ["/", "/products"]);
    return created(brand);
  } catch (error) {
    return handleApiError(error);
  }
}
