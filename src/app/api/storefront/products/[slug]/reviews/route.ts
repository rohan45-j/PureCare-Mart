import { ReviewStatus } from "@prisma/client";
import { z } from "zod";
import { enforceSameOrigin } from "@/lib/auth/origin";
import { getCustomerAuthContext } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { created, handleApiError } from "@/lib/utils/api-response";
import { NotFoundError } from "@/lib/utils/errors";
import { enforceRateLimit, getClientIp } from "@/lib/utils/rate-limit";
import { createAdminNotification } from "@/services/audit.service";

const reviewSchema = z.object({
  authorName: z.string().trim().min(2).max(80).optional(),
  rating: z.coerce.number().int().min(1).max(5),
  title: z.string().trim().max(120).optional().nullable(),
  comment: z.string().trim().min(5, "Review must be at least 5 characters").max(1000),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    enforceSameOrigin(request);
    enforceRateLimit(`review:${getClientIp(request)}`, 10, 15 * 60 * 1000);

    const { slug } = await context.params;
    const customer = await getCustomerAuthContext();
    const body = await request.json();
    const parsed = reviewSchema.parse(body);

    const product = await prisma.product.findFirst({
      where: { slug, isActive: true },
    });
    if (!product) throw new NotFoundError("Product not found");

    let isVerifiedPurchase = false;
    if (customer) {
      const deliveredOrder = await prisma.order.findFirst({
        where: {
          customerId: customer.customerId,
          orderStatus: "DELIVERED",
          items: { some: { productId: product.id } },
        },
      });
      isVerifiedPurchase = Boolean(deliveredOrder);
    }

    const review = await prisma.review.create({
      data: {
        productId: product.id,
        customerId: customer?.customerId ?? null,
        authorName: customer?.name || parsed.authorName || "Verified Shopper",
        rating: parsed.rating,
        title: parsed.title ?? null,
        comment: parsed.comment,
        isVerifiedPurchase,
        status: ReviewStatus.PENDING,
      },
    });

    await createAdminNotification({
      type: "NEW_REVIEW",
      title: "New Product Review",
      message: `${review.rating}-star review submitted for ${product.title}`,
      targetUrl: "/admin/reviews",
    });

    return created(review);
  } catch (error) {
    return handleApiError(error);
  }
}
