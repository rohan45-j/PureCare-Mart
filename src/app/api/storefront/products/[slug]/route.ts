import { handleApiError, ok } from "@/lib/utils/api-response";
import { getPublicProductBySlug } from "@/services/catalog.service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const data = await getPublicProductBySlug(slug);
    return ok(data);
  } catch (error) {
    return handleApiError(error);
  }
}
