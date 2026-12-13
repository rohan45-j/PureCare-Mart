import { enforceSameOrigin } from "@/lib/auth/origin";
import { requireAdminPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { prisma } from "@/lib/db/prisma";
import { handleApiError, ok } from "@/lib/utils/api-response";
import { ConflictError, NotFoundError } from "@/lib/utils/errors";
import { getClientIp } from "@/lib/utils/rate-limit";
import { roleInputSchema } from "@/lib/validators/auth";
import { recordAuditLog } from "@/services/audit.service";
import { upsertRole } from "@/services/auth.service";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    enforceSameOrigin(request);
    const admin = await requireAdminPermission(PERMISSIONS.ROLES_WRITE);
    const { id } = await context.params;
    const body = await request.json();
    const parsed = roleInputSchema.parse(body);

    const role = await upsertRole({ roleId: id, ...parsed });

    await recordAuditLog({
      actorAdminId: admin.adminId,
      actorEmail: admin.email,
      action: "ROLE_UPDATED",
      entityType: "Role",
      entityId: id,
      afterData: { name: role.name, permissions: parsed.permissionKeys },
      ipAddress: getClientIp(request),
    });

    return ok(role);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    enforceSameOrigin(request);
    const admin = await requireAdminPermission(PERMISSIONS.ROLES_WRITE);
    const { id } = await context.params;

    const existing = await prisma.role.findUnique({
      where: { id },
      include: { _count: { select: { adminUsers: true } } },
    });
    if (!existing) throw new NotFoundError("Role not found");
    if (existing.isSystem) {
      throw new ConflictError("System roles cannot be deleted");
    }
    if (existing._count.adminUsers > 0) {
      throw new ConflictError("Cannot delete a role assigned to staff users");
    }

    await prisma.role.delete({ where: { id } });

    await recordAuditLog({
      actorAdminId: admin.adminId,
      actorEmail: admin.email,
      action: "ROLE_DELETED",
      entityType: "Role",
      entityId: id,
      beforeData: { name: existing.name, slug: existing.slug },
      ipAddress: getClientIp(request),
    });

    return ok({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
