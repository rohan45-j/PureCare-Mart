import { prisma } from "@/lib/db/prisma";
import { handleApiError, ok } from "@/lib/utils/api-response";
import { NotFoundError } from "@/lib/utils/errors";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const page = await prisma.page.findFirst({
      where: { slug, isPublished: true },
    });
    if (!page) {
      throw new NotFoundError("Page not found");
    }
    return ok(page);
  } catch (error) {
    return handleApiError(error);
  }
}
