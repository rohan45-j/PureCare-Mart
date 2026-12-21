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

function toCardData(items: Array<Record<string, unknown>>): ProductCardData[] {
  return items.map((p) => ({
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
      size: (v.size as string | null) ?? null,
      colorName: (v.colorName as string | null) ?? null,
      colorHex: (v.colorHex as string | null) ?? null,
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
}

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page ?? "1") || 1);
  const limit = 16;

  const q = typeof sp.q === "string" ? sp.q : undefined;
  const category = typeof sp.category === "string" ? sp.category : undefined;
  const brand = typeof sp.brand === "string" ? sp.brand : undefined;
  const section = typeof sp.section === "string" ? sp.section : undefined;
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

  let products: ProductCardData[] = [];
  let total = 0;
  let categories: Awaited<ReturnType<typeof listPublicCategories>> = [];
  let brands: Awaited<ReturnType<typeof listPublicBrands>> = [];

  try {
    const [prodRes, catRes, brandRes] = await Promise.all([
      queryPublicProducts({
        q,
        categorySlug: category,
        brandSlug: brand,
        sectionSlug: section,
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
    products = toCardData(
      prodRes.items as unknown as Array<Record<string, unknown>>
    );
    total = prodRes.total;
    categories = catRes;
    brands = brandRes;
  } catch (err) {
    console.error("[PRODUCTS_PAGE_DB_ERROR]", err);
  }

  const { locale, t, tLabel } = await getServerI18n();
  return (
    <CatalogExplorer
      basePath="/products"
      heading={
        section
          ? tLabel(section.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()))
          : t("catalog.allProducts")
      }
      subheading={
        locale === "bn"
          ? "বেবি ডায়াপার, ওয়েট ওয়াইপস, ফর্মুলা ও পারিবারিক যত্নের নির্ভরযোগ্য পণ্য।"
          : "Explore genuine baby diapers, wet wipes, infant formula, and family care essentials."
      }
      breadcrumbs={[{ label: t("common.home"), href: "/" }, { label: t("common.products") }]}
      products={products}
      total={total}
      page={page}
      limit={limit}
      categories={categories}
      brands={brands}
      activeFilters={{
        q,
        category,
        brand,
        section,
        minPrice,
        maxPrice,
        inStock,
        sort,
      }}
    />
  );
}
