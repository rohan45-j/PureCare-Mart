import { enforceSameOrigin } from "@/lib/auth/origin";
import { requireAdminPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { prisma } from "@/lib/db/prisma";
import { created, handleApiError, ok } from "@/lib/utils/api-response";
import { getClientIp } from "@/lib/utils/rate-limit";
import { slugify } from "@/lib/utils/sanitize";
import { categoryInputSchema } from "@/lib/validators/catalog";
import { recordAuditLog } from "@/services/audit.service";
import { CACHE_TAGS, invalidateStorefrontCache } from "@/lib/cache/storefront-cache";

export async function GET() {
  try {
    await requireAdminPermission(PERMISSIONS.CATEGORIES_READ);
    const categories = await prisma.category.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: {
        parent: { select: { id: true, name: true } },
        _count: { select: { products: true, children: true } },
      },
    });
    return ok(categories);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    enforceSameOrigin(request);
    const admin = await requireAdminPermission(PERMISSIONS.CATEGORIES_WRITE);
    const body = await request.json();
    const parsed = categoryInputSchema.parse(body);

    const slug = slugify(parsed.slug || parsed.name);
    const category = await prisma.category.create({
      data: {
        name: parsed.name,
        slug,
        parentId: parsed.parentId ?? null,
        iconUrl: parsed.iconUrl || null,
        description: parsed.description ?? null,
        sortOrder: parsed.sortOrder,
        isActive: parsed.isActive,
        isFeatured: parsed.isFeatured,
      },
    });

    await recordAuditLog({
      actorAdminId: admin.adminId,
      actorEmail: admin.email,
      action: "CATEGORY_CREATED",
      entityType: "Category",
      entityId: category.id,
      afterData: category,
      ipAddress: getClientIp(request),
    });

    invalidateStorefrontCache([CACHE_TAGS.CATEGORIES, CACHE_TAGS.BOOTSTRAP, CACHE_TAGS.HOME], ["/", "/products"]);
    return created(category);
  } catch (error) {
    return handleApiError(error);
  }
}
