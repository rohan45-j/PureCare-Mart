import { enforceSameOrigin } from "@/lib/auth/origin";
import { requireAdminPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { prisma } from "@/lib/db/prisma";
import { created, handleApiError, ok } from "@/lib/utils/api-response";
import { getClientIp } from "@/lib/utils/rate-limit";
import { roleInputSchema } from "@/lib/validators/auth";
import { recordAuditLog } from "@/services/audit.service";
import { upsertRole } from "@/services/auth.service";

export async function GET() {
  try {
    await requireAdminPermission(PERMISSIONS.ROLES_READ);
    const [roles, permissions] = await Promise.all([
      prisma.role.findMany({
        orderBy: { name: "asc" },
        include: {
          permissions: { include: { permission: true } },
          _count: { select: { adminUsers: true } },
        },
      }),
      prisma.permission.findMany({ orderBy: [{ module: "asc" }, { action: "asc" }] }),
    ]);
    return ok({ roles, permissions });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    enforceSameOrigin(request);
    const admin = await requireAdminPermission(PERMISSIONS.ROLES_WRITE);
    const body = await request.json();
    const parsed = roleInputSchema.parse(body);

    const role = await upsertRole(parsed);

    await recordAuditLog({
      actorAdminId: admin.adminId,
      actorEmail: admin.email,
      action: "ROLE_CREATED",
      entityType: "Role",
      entityId: role.id,
      afterData: { name: role.name, permissions: parsed.permissionKeys },
      ipAddress: getClientIp(request),
    });

    return created(role);
  } catch (error) {
    return handleApiError(error);
  }
}
