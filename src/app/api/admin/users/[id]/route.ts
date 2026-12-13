import { enforceSameOrigin } from "@/lib/auth/origin";
import { requireAdminPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { handleApiError, ok } from "@/lib/utils/api-response";
import { BadRequestError } from "@/lib/utils/errors";
import { getClientIp } from "@/lib/utils/rate-limit";
import { updateAdminUserSchema } from "@/lib/validators/auth";
import { recordAuditLog } from "@/services/audit.service";
import { updateStaffUser } from "@/services/auth.service";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    enforceSameOrigin(request);
    const admin = await requireAdminPermission(PERMISSIONS.USERS_WRITE);
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateAdminUserSchema.parse(body);

    if (id === admin.adminId && parsed.isActive === false) {
      throw new BadRequestError("You cannot suspend your own account");
    }

    const updated = await updateStaffUser(id, parsed);

    await recordAuditLog({
      actorAdminId: admin.adminId,
      actorEmail: admin.email,
      action: "ADMIN_USER_UPDATED",
      entityType: "AdminUser",
      entityId: id,
      afterData: {
        name: updated.name,
        roleId: updated.roleId,
        isActive: updated.isActive,
      },
      ipAddress: getClientIp(request),
    });

    return ok(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
