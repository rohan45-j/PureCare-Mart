import { requireAdminPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { handleApiError, ok } from "@/lib/utils/api-response";
import { getAdminDashboardAnalytics } from "@/services/cms.service";

export async function GET() {
  try {
    await requireAdminPermission(PERMISSIONS.ANALYTICS_READ);
    const analytics = await getAdminDashboardAnalytics();
    return ok(analytics);
  } catch (error) {
    return handleApiError(error);
  }
}
