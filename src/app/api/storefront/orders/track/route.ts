import { NextRequest } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { handleApiError, ok } from "@/lib/utils/api-response";
import { BadRequestError, NotFoundError } from "@/lib/utils/errors";
import { enforceRateLimit, getClientIp } from "@/lib/utils/rate-limit";

export async function GET(request: NextRequest) {
  try {
    enforceRateLimit(`track:${getClientIp(request)}`, 20, 10 * 60 * 1000);

    const orderNumber = request.nextUrl.searchParams.get("orderNumber")?.trim();
    const phone = request.nextUrl.searchParams.get("phone")?.trim();

    if (!orderNumber || !phone) {
      throw new BadRequestError("Both orderNumber and phone are required");
    }

    const order = await prisma.order.findFirst({
      where: {
        orderNumber,
        customerPhone: phone,
      },
      select: {
        orderNumber: true,
        orderStatus: true,
        paymentMethod: true,
        paymentStatus: true,
        totalAmount: true,
        shippingZoneName: true,
        trackingNumber: true,
        createdAt: true,
        items: {
          select: {
            productTitle: true,
            variantLabel: true,
            imageUrl: true,
            quantity: true,
            lineTotal: true,
            product: {
              select: {
                slug: true,
                images: {
                  orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }],
                  take: 1,
                  select: { url: true },
                },
              },
            },
          },
        },
        statusHistory: {
          orderBy: { createdAt: "desc" },
          select: {
            toStatus: true,
            note: true,
            createdAt: true,
          },
        },
      },
    });

    if (!order) {
      throw new NotFoundError("No matching order found");
    }

    return ok(order);
  } catch (error) {
    return handleApiError(error);
  }
}
