import { handleApiError, ok } from "@/lib/utils/api-response";
import { getPublicStoreBootstrap } from "@/services/cms.service";

export async function GET() {
  try {
    const data = await getPublicStoreBootstrap();
    return ok(data);
  } catch (error) {
    return handleApiError(error);
  }
}
