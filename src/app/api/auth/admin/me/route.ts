import { requireAdminAuth } from "@/lib/auth/session";
import { handleApiError, ok } from "@/lib/utils/api-response";

export async function GET() {
  try {
    const admin = await requireAdminAuth();
    return ok({
      admin: {
        id: admin.adminId,
        userId: admin.userId,
        name: admin.name,
        email: admin.email,
        role: {
          id: admin.roleId,
          slug: admin.roleSlug,
          name: admin.roleName,
        },
        permissions: Array.from(admin.permissions),
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
