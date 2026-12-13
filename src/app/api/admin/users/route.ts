import { enforceSameOrigin } from "@/lib/auth/origin";
import { requireAdminPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { prisma } from "@/lib/db/prisma";
import { created, handleApiError, ok } from "@/lib/utils/api-response";
import { getClientIp } from "@/lib/utils/rate-limit";
import { createAdminUserSchema } from "@/lib/validators/auth";
import { recordAuditLog } from "@/services/audit.service";
import { createStaffUser } from "@/services/auth.service";

export async function GET() {
  try {
    await requireAdminPermission(PERMISSIONS.USERS_READ);
    const users = await prisma.adminUser.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        role: { select: { id: true, name: true, slug: true } },
        user: {
          select: { id: true, email: true, phone: true, isActive: true, lastLoginAt: true },
        },
      },
    });
    return ok(users);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    enforceSameOrigin(request);
    const admin = await requireAdminPermission(PERMISSIONS.USERS_WRITE);
    const body = await request.json();
    const parsed = createAdminUserSchema.parse(body);

    const createdStaff = await createStaffUser({
      name: parsed.name,
      email: parsed.email,
      phone: parsed.phone || undefined,
      password: parsed.password,
      roleId: parsed.roleId,
      isActive: parsed.isActive,
    });

    await recordAuditLog({
      actorAdminId: admin.adminId,
      actorEmail: admin.email,
      action: "ADMIN_USER_CREATED",
      entityType: "AdminUser",
      entityId: createdStaff.id,
      afterData: {
        name: createdStaff.name,
        email: createdStaff.user.email,
        roleId: createdStaff.roleId,
      },
      ipAddress: getClientIp(request),
    });

    return created(createdStaff);
  } catch (error) {
    return handleApiError(error);
  }
}
