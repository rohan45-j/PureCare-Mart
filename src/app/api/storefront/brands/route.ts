import { handleApiError, ok } from "@/lib/utils/api-response";
import { listPublicBrands } from "@/services/catalog.service";

export async function GET() {
  try {
    const brands = await listPublicBrands();
    return ok(brands);
  } catch (error) {
    return handleApiError(error);
  }
}
