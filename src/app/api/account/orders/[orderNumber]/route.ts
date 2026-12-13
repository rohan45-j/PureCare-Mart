import { requireCustomerAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { handleApiError, ok } from "@/lib/utils/api-response";
import { NotFoundError } from "@/lib/utils/errors";

export async function GET(
  _request: Request,
  context: { params: Promise<{ orderNumber: string }> }
) {
  try {
    const customer = await requireCustomerAuth();
    const { orderNumber } = await context.params;

    const order = await prisma.order.findFirst({
      where: {
        orderNumber,
        customerId: customer.customerId,
      },
      include: {
        items: {
          include: {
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
        payments: {
          select: {
            id: true,
            provider: true,
            status: true,
            providerTrxId: true,
            amount: true,
            verifiedAt: true,
          },
        },
        statusHistory: { orderBy: { createdAt: "desc" } },
      },
    });

    if (!order) throw new NotFoundError("Order not found");
    return ok(order);
  } catch (error) {
    return handleApiError(error);
  }
}
