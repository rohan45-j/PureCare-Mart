import { OrderStatus } from "@prisma/client";
import { enforceSameOrigin } from "@/lib/auth/origin";
import { requireAdminPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { handleApiError, ok } from "@/lib/utils/api-response";
import { getClientIp } from "@/lib/utils/rate-limit";
import { updateOrderStatusSchema } from "@/lib/validators/commerce";
import { recordAuditLog } from "@/services/audit.service";
import { transitionOrderStatus } from "@/services/order.service";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    enforceSameOrigin(request);
    const admin = await requireAdminPermission(PERMISSIONS.ORDERS_WRITE);
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateOrderStatusSchema.parse(body);

    const updated = await transitionOrderStatus({
      orderId: id,
      nextStatus: parsed.orderStatus as OrderStatus,
      note: parsed.note,
      trackingNumber: parsed.trackingNumber,
      actorAdminId: admin.adminId,
    });

    await recordAuditLog({
      actorAdminId: admin.adminId,
      actorEmail: admin.email,
      action: "ORDER_STATUS_UPDATED",
      entityType: "Order",
      entityId: id,
      afterData: {
        orderStatus: updated.orderStatus,
        trackingNumber: updated.trackingNumber,
      },
      ipAddress: getClientIp(request),
    });

    return ok(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
