import { requireAdminPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { prisma } from "@/lib/db/prisma";
import { handleApiError, ok } from "@/lib/utils/api-response";
import { NotFoundError } from "@/lib/utils/errors";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdminPermission(PERMISSIONS.ORDERS_READ);
    const { id } = await context.params;
    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        customer: true,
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
        payments: true,
        statusHistory: {
          orderBy: { createdAt: "desc" },
          include: { changedByAdmin: { select: { id: true, name: true } } },
        },
      },
    });
    if (!order) throw new NotFoundError("Order not found");
    return ok(order);
  } catch (error) {
    return handleApiError(error);
  }
}
