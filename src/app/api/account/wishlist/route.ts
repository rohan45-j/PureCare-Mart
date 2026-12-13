import { z } from "zod";
import { enforceSameOrigin } from "@/lib/auth/origin";
import { requireCustomerAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { handleApiError, ok } from "@/lib/utils/api-response";

export async function GET() {
  try {
    const auth = await requireCustomerAuth();
    const items = await prisma.wishlistItem.findMany({
      where: { customerId: auth.customerId },
      orderBy: { createdAt: "desc" },
      include: {
        product: {
          include: {
            category: { select: { name: true, slug: true } },
            images: {
              orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }],
              take: 1,
            },
            variants: {
              where: { isActive: true },
              orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
              include: { inventory: true },
            },
          },
        },
      },
    });
    return ok(items);
  } catch (error) {
    return handleApiError(error);
  }
}

const toggleSchema = z.object({ productId: z.string().min(1) });

export async function POST(request: Request) {
  try {
    enforceSameOrigin(request);
    const auth = await requireCustomerAuth();
    const { productId } = toggleSchema.parse(await request.json());

    const existing = await prisma.wishlistItem.findUnique({
      where: {
        customerId_productId: {
          customerId: auth.customerId,
          productId,
        },
      },
    });

    if (existing) {
      await prisma.wishlistItem.delete({ where: { id: existing.id } });
      return ok({ wishlisted: false });
    }

    await prisma.wishlistItem.create({
      data: {
        customerId: auth.customerId,
        productId,
      },
    });

    return ok({ wishlisted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
