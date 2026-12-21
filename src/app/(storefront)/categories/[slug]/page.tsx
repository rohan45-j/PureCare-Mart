import React from "react";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db/prisma";
import {
  listPublicBrands,
  listPublicCategories,
  queryPublicProducts,
} from "@/services/catalog.service";
import { CatalogExplorer } from "@/components/storefront/CatalogExplorer";
import type { ProductCardData } from "@/components/storefront/QuickViewModal";
import { getServerI18n } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

export default async function CategoryDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page ?? "1") || 1);
  const limit = 16;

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

  const category = await prisma.category.findUnique({
    where: { slug },
    include: { parent: { select: { name: true, slug: true } } },
  });

  if (!category || !category.isActive) {
    notFound();
  }

  const [prodRes, categories, brands] = await Promise.all([
    queryPublicProducts({
      categorySlug: slug,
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

  const { t } = await getServerI18n();
  const breadcrumbs = [
    { label: t("common.home"), href: "/" },
    { label: t("common.categories"), href: "/categories" },
    ...(category.parent
      ? [{ label: category.parent.name, href: `/categories/${category.parent.slug}` }]
      : []),
    { label: category.name },
  ];

  return (
    <CatalogExplorer
      basePath={`/categories/${slug}`}
      heading={category.name}
      subheading={
        category.description ||
        `Browse all authentic ${category.name} products available for fast home delivery.`
      }
      breadcrumbs={breadcrumbs}
      products={products}
      total={prodRes.total}
      page={page}
      limit={limit}
      categories={categories}
      brands={brands}
      activeFilters={{
        category: slug,
        brand,
        minPrice,
        maxPrice,
        inStock,
        sort,
      }}
    />
  );
}
