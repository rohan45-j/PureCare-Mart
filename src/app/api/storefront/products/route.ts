import { NextRequest } from "next/server";
import { handleApiError, ok } from "@/lib/utils/api-response";
import { parsePagination } from "@/lib/utils/sanitize";
import { queryPublicProducts } from "@/services/catalog.service";

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const { page, limit, skip } = parsePagination(sp, 16, 60);

    const minPriceRaw = sp.get("minPrice");
    const maxPriceRaw = sp.get("maxPrice");
    const sortParam = sp.get("sort");
    const sort =
      sortParam === "price_asc" ||
      sortParam === "price_desc" ||
      sortParam === "popular" ||
      sortParam === "newest"
        ? sortParam
        : "newest";

    const { items, total } = await queryPublicProducts({
      q: sp.get("q") ?? undefined,
      categorySlug: sp.get("category") ?? undefined,
      brandSlug: sp.get("brand") ?? undefined,
      sectionSlug: sp.get("section") ?? undefined,
      minPrice: minPriceRaw ? Number(minPriceRaw) : undefined,
      maxPrice: maxPriceRaw ? Number(maxPriceRaw) : undefined,
      inStockOnly: sp.get("inStock") === "true",
      sort,
      skip,
      limit,
    });

    return ok(items, 200, {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
