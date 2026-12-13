import { handleApiError, ok } from "@/lib/utils/api-response";
import { listPublicCategories } from "@/services/catalog.service";

export async function GET() {
  try {
    const categories = await listPublicCategories();
    return ok(categories);
  } catch (error) {
    return handleApiError(error);
  }
}
