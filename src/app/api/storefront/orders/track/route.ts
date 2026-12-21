import { NextRequest } from "next/server";
import { getCustomerAuthContext } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { normalizeBdPhone } from "@/lib/sms/otp-provider";
import { handleApiError, ok } from "@/lib/utils/api-response";
import { BadRequestError, NotFoundError } from "@/lib/utils/errors";
import { enforceRateLimit, getClientIp } from "@/lib/utils/rate-limit";

export async function GET(request: NextRequest) {
  try {
    enforceRateLimit(`track:${getClientIp(request)}`, 30, 10 * 60 * 1000);

    const rawOrderNumber = request.nextUrl.searchParams.get("orderNumber")?.trim();
    const rawPhone = request.nextUrl.searchParams.get("phone")?.trim();

    if (!rawOrderNumber) {
      throw new BadRequestError("Order number is required");
    }

    const orderNumber = rawOrderNumber.toUpperCase();
    const auth = await getCustomerAuthContext();

    let whereClause: Record<string, unknown>;
    if (rawPhone) {
      const normalized = normalizeBdPhone(rawPhone);
      const phoneVariants = Array.from(
        new Set([rawPhone, normalized, `+88${normalized}`, `88${normalized}`])
      ).filter(Boolean);
      whereClause = {
        orderNumber,
        customerPhone: { in: phoneVariants },
      };
    } else if (auth?.customerId) {
      whereClause = {
        orderNumber,
        customerId: auth.customerId,
      };
    } else {
      throw new BadRequestError(
        "Both orderNumber and mobile number are required"
      );
    }

    const order = await prisma.order.findFirst({
      where: whereClause,
      select: {
        orderNumber: true,
        customerName: true,
        customerPhone: true,
        shippingAddress: true,
        shippingCity: true,
        shippingArea: true,
        shippingZoneName: true,
        shippingMethodName: true,
        subtotal: true,
        productDiscount: true,
        couponDiscount: true,
        shippingFee: true,
        totalWeightGrams: true,
        totalAmount: true,
        paymentMethod: true,
        paymentStatus: true,
        orderStatus: true,
        trackingNumber: true,
        createdAt: true,
        items: {
          select: {
            id: true,
            productTitle: true,
            variantLabel: true,
            sku: true,
            imageUrl: true,
            quantity: true,
            unitWeightGrams: true,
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
            id: true,
            toStatus: true,
            note: true,
            createdAt: true,
          },
        },
      },
    });

    if (!order) {
      throw new NotFoundError(
        "No matching order found. Please check your order number and mobile number."
      );
    }

    return ok(order);
  } catch (error) {
    return handleApiError(error);
  }
}
