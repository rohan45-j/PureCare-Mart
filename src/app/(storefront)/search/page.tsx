import React from "react";
import {
  listPublicBrands,
  listPublicCategories,
  queryPublicProducts,
} from "@/services/catalog.service";
import { CatalogExplorer } from "@/components/storefront/CatalogExplorer";
import type { ProductCardData } from "@/components/storefront/QuickViewModal";
import { getServerI18n } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

export default async function SearchResultsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ locale, t }, sp] = await Promise.all([
    getServerI18n(),
    searchParams,
  ]);
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const page = Math.max(1, Number(sp.page ?? "1") || 1);
  const limit = 16;

  const category = typeof sp.category === "string" ? sp.category : undefined;
  const brand = typeof sp.brand === "string" ? sp.brand : undefined;
  const minPrice = typeof sp.minPrice === "string" ? sp.minPrice : undefined;
  const maxPrice = typeof sp.maxPrice === "string" ? sp.maxPrice : undefined;
  const inStock = sp.inStock === "true";
  const sort =
    sp.sort === "price_asc" ||
    sp.sort === "price_desc" ||
    sp.sort === "popular" ||
    sp.sort === "newest"
      ? sp.sort
      : "newest";

  const [prodRes, categories, brands] = await Promise.all([
    queryPublicProducts({
      q: q || undefined,
      categorySlug: category,
      brandSlug: brand,
      minPrice: minPrice ? Number(minPrice) : undefined,
      maxPrice: maxPrice ? Number(maxPrice) : undefined,
      inStockOnly: inStock,
      sort,
      skip: (page - 1) * limit,
      limit,
    }),
    listPublicCategories(),
    listPublicBrands(),
  ]);

  const products: ProductCardData[] = (
    prodRes.items as unknown as Array<Record<string, unknown>>
  ).map((p) => ({
    id: String(p.id),
    title: String(p.title),
    slug: String(p.slug),
    shortDescription: (p.shortDescription as string | null) ?? null,
    baseRegularPrice: Number(p.baseRegularPrice),
    baseSalePrice: Number(p.baseSalePrice),
    weightGrams: Number(p.weightGrams ?? 0),
    ratingAvg: Number(p.ratingAvg ?? 0),
    reviewCount: Number(p.reviewCount ?? 0),
    category: (p.category as { name: string; slug: string } | null) ?? null,
    images: (p.images as Array<{ url: string; altText?: string | null }>) ?? [],
    variants: ((p.variants as Array<Record<string, unknown>>) ?? []).map((v) => ({
      id: String(v.id),
      sku: String(v.sku),
      title: String(v.title),
      regularPrice: Number(v.regularPrice),
      salePrice: Number(v.salePrice),
      weightGrams: v.weightGrams != null ? Number(v.weightGrams) : null,
      isDefault: Boolean(v.isDefault),
      inventory: v.inventory
        ? {
            quantityOnHand: Number(
              (v.inventory as { quantityOnHand: number }).quantityOnHand
            ),
          }
        : null,
    })),
  }));

  return (
    <CatalogExplorer
      basePath="/search"
      heading={
        q
          ? `${t("catalog.searchFor")} "${q}"`
          : t("catalog.searchResults")
      }
      subheading={
        locale === "bn"
          ? `${prodRes.total}টি মিল পাওয়া পণ্য দেখানো হচ্ছে।`
          : `Found ${prodRes.total} matching product${prodRes.total === 1 ? "" : "s"}.`
      }
      breadcrumbs={[
        { label: t("common.home"), href: "/" },
        { label: q ? `${t("common.search")}: ${q}` : t("common.search") },
      ]}
      products={products}
      total={prodRes.total}
      page={page}
      limit={limit}
      categories={categories}
      brands={brands}
      activeFilters={{
        q,
        category,
        brand,
        minPrice,
        maxPrice,
        inStock,
        sort,
      }}
    />
  );
}
