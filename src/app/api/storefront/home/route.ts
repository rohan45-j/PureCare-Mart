import { handleApiError, ok } from "@/lib/utils/api-response";
import { getPublicHomepageData } from "@/services/cms.service";

export async function GET() {
  try {
    const data = await getPublicHomepageData();
    return ok(data);
  } catch (error) {
    return handleApiError(error);
  }
}
