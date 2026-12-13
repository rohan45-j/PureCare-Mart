import { NextRequest } from "next/server";
import { handleApiError, ok } from "@/lib/utils/api-response";
import { queryPublicProducts } from "@/services/catalog.service";

export async function GET(request: NextRequest) {
  try {
    const q = request.nextUrl.searchParams.get("q")?.trim() ?? "";
    const rawLimit = Number(request.nextUrl.searchParams.get("limit") ?? "8");
    const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(rawLimit, 1), 20) : 8;

    if (!q) {
      return ok({ items: [] });
    }

    const { items } = await queryPublicProducts({
      q,
      skip: 0,
      limit,
    });

    const formatted = items.map((p) => ({
      id: p.id,
      title: p.title,
      slug: p.slug,
      categoryName: p.category.name,
      primaryImageUrl: p.images[0]?.url ?? null,
      regularPrice: Number(p.baseRegularPrice),
      salePrice: Number(p.baseSalePrice),
    }));

    return ok({ items: formatted });
  } catch (error) {
    return handleApiError(error);
  }
}
