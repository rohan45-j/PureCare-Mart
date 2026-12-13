import { NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
import { enforceSameOrigin } from "@/lib/auth/origin";
import { requireAdminPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { prisma } from "@/lib/db/prisma";
import { created, handleApiError, ok } from "@/lib/utils/api-response";
import { getClientIp } from "@/lib/utils/rate-limit";
import { parsePagination } from "@/lib/utils/sanitize";
import { productInputSchema } from "@/lib/validators/catalog";
import { recordAuditLog } from "@/services/audit.service";
import { createProductWithVariants } from "@/services/catalog.service";
import { CACHE_TAGS, invalidateStorefrontCache } from "@/lib/cache/storefront-cache";

export async function GET(request: NextRequest) {
  try {
    await requireAdminPermission(PERMISSIONS.PRODUCTS_READ);
    const sp = request.nextUrl.searchParams;
    const { page, limit, skip } = parsePagination(sp, 20, 100);
    const q = sp.get("q")?.trim();
    const categoryId = sp.get("categoryId")?.trim();
    const brandId = sp.get("brandId")?.trim();

    const where: Prisma.ProductWhereInput = {
      ...(q ? { title: { contains: q, mode: "insensitive" } } : {}),
      ...(categoryId ? { categoryId } : {}),
      ...(brandId ? { brandId } : {}),
    };

    const [items, total] = await Promise.all([
      prisma.product.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
        include: {
          category: { select: { id: true, name: true } },
          brand: { select: { id: true, name: true } },
          images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }], take: 1 },
          variants: { include: { inventory: true } },
        },
      }),
      prisma.product.count({ where }),
    ]);

    return ok(items, 200, {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    enforceSameOrigin(request);
    const admin = await requireAdminPermission(PERMISSIONS.PRODUCTS_WRITE);
    const body = await request.json();
    const parsed = productInputSchema.parse(body);

    const product = await createProductWithVariants({
      ...parsed,
      actorAdminId: admin.adminId,
    });

    await recordAuditLog({
      actorAdminId: admin.adminId,
      actorEmail: admin.email,
      action: "PRODUCT_CREATED",
      entityType: "Product",
      entityId: product.id,
      afterData: { title: product.title, slug: product.slug },
      ipAddress: getClientIp(request),
    });

    invalidateStorefrontCache([CACHE_TAGS.PRODUCTS, CACHE_TAGS.HOME], ["/", "/products"]);

    return created(product);
  } catch (error) {
    return handleApiError(error);
  }
}
