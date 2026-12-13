import { z } from "zod";
import { enforceSameOrigin } from "@/lib/auth/origin";
import { requireAdminPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { prisma } from "@/lib/db/prisma";
import { created, handleApiError, ok } from "@/lib/utils/api-response";
import { getClientIp } from "@/lib/utils/rate-limit";
import { slugify } from "@/lib/utils/sanitize";
import { recordAuditLog } from "@/services/audit.service";
import { CACHE_TAGS, invalidateStorefrontCache } from "@/lib/cache/storefront-cache";

export async function GET() {
  try {
    await requireAdminPermission(PERMISSIONS.CMS_READ);
    const sections = await prisma.homepageSection.findMany({
      orderBy: { sortOrder: "asc" },
      include: {
        products: {
          orderBy: { sortOrder: "asc" },
          include: {
            product: {
              select: {
                id: true,
                title: true,
                slug: true,
                baseSalePrice: true,
                category: { select: { name: true } },
                images: {
                  orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }],
                  take: 1,
                },
              },
            },
          },
        },
      },
    });
    return ok(sections);
  } catch (error) {
    return handleApiError(error);
  }
}

const sectionSchema = z.object({
  title: z.string().trim().min(2).max(120),
  slug: z.string().trim().min(2).max(120).optional(),
  subtitle: z.string().trim().max(255).optional().nullable(),
  hasCountdown: z.boolean().default(false),
  countdownEndsAt: z.string().datetime().optional().nullable(),
  sortOrder: z.coerce.number().int().min(0).default(0),
  maxItems: z.coerce.number().int().min(1).max(30).default(10),
  isActive: z.boolean().default(true),
  productIds: z.array(z.string().min(1)).default([]),
});

export async function POST(request: Request) {
  try {
    enforceSameOrigin(request);
    const admin = await requireAdminPermission(PERMISSIONS.CMS_WRITE);
    const body = await request.json();
    const parsed = sectionSchema.parse(body);

    const section = await prisma.homepageSection.create({
      data: {
        title: parsed.title,
        slug: slugify(parsed.slug || parsed.title),
        subtitle: parsed.subtitle ?? null,
        hasCountdown: parsed.hasCountdown,
        countdownEndsAt: parsed.countdownEndsAt
          ? new Date(parsed.countdownEndsAt)
          : null,
        sortOrder: parsed.sortOrder,
        maxItems: parsed.maxItems,
        isActive: parsed.isActive,
        products: {
          create: parsed.productIds.map((productId, idx) => ({
            productId,
            sortOrder: idx,
          })),
        },
      },
      include: {
        products: {
          include: {
            product: {
              select: {
                id: true,
                title: true,
                slug: true,
                baseSalePrice: true,
                category: { select: { name: true } },
                images: {
                  orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }],
                  take: 1,
                },
              },
            },
          },
        },
      },
    });

    await recordAuditLog({
      actorAdminId: admin.adminId,
      actorEmail: admin.email,
      action: "HOMEPAGE_SECTION_CREATED",
      entityType: "HomepageSection",
      entityId: section.id,
      afterData: { title: section.title, slug: section.slug },
      ipAddress: getClientIp(request),
    });

    invalidateStorefrontCache([CACHE_TAGS.HOME], ["/"]);
    return created(section);
  } catch (error) {
    return handleApiError(error);
  }
}
