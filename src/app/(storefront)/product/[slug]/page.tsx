import React from "react";
import { notFound } from "next/navigation";
import { sanitizeRichHtml } from "@/lib/utils/sanitize";
import { getPublicProductBySlug } from "@/services/catalog.service";
import { PdpClient } from "@/components/storefront/PdpClient";

export const dynamic = "force-dynamic";

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  let data: Awaited<ReturnType<typeof getPublicProductBySlug>> | null = null;
  try {
    data = await getPublicProductBySlug(slug);
  } catch {
    notFound();
  }

  const p = data.product;

  return (
    <PdpClient
      product={{
        id: p.id,
        title: p.title,
        slug: p.slug,
        shortDescription: p.shortDescription,
        descriptionHtml: p.descriptionHtml
          ? sanitizeRichHtml(p.descriptionHtml)
          : null,
        weightGrams: p.weightGrams ?? 0,
        ratingAvg: Number(p.ratingAvg),
        reviewCount: p.reviewCount,
        category: {
          id: p.category.id,
          name: p.category.name,
          slug: p.category.slug,
          parent: p.category.parent
            ? { name: p.category.parent.name, slug: p.category.parent.slug }
            : null,
        },
        brand: p.brand
          ? { id: p.brand.id, name: p.brand.name, slug: p.brand.slug }
          : null,
        images: p.images.map((img) => ({
          id: img.id,
          url: img.url,
          altText: img.altText,
        })),
        variants: p.variants.map((v) => ({
          id: v.id,
          sku: v.sku,
          title: v.title,
          size: v.size,
          colorName: v.colorName,
          colorHex: v.colorHex,
          colorSwatchUrl: v.colorSwatchUrl,
          regularPrice: Number(v.regularPrice),
          salePrice: Number(v.salePrice),
          weightGrams: v.weightGrams ?? null,
          isDefault: v.isDefault,
          stockQty: v.inventory?.quantityOnHand ?? 0,
        })),
        reviews: p.reviews.map((r) => ({
          id: r.id,
          authorName: r.authorName,
          rating: r.rating,
          title: r.title,
          comment: r.comment,
          isVerifiedPurchase: r.isVerifiedPurchase,
          adminReply: r.adminReply,
          createdAt: r.createdAt.toISOString(),
        })),
      }}
      relatedProducts={data.relatedProducts.map((rel) => ({
        id: rel.id,
        title: rel.title,
        slug: rel.slug,
        shortDescription: rel.shortDescription ?? null,
        baseRegularPrice: Number(rel.baseRegularPrice),
        baseSalePrice: Number(rel.baseSalePrice),
        weightGrams: rel.weightGrams ?? 0,
        ratingAvg: Number(rel.ratingAvg),
        reviewCount: rel.reviewCount ?? 0,
        category: rel.category
          ? { name: rel.category.name, slug: rel.category.slug }
          : null,
        images: rel.images.map((img) => ({
          url: img.url,
          altText: img.altText,
        })),
        variants: rel.variants.map((v) => ({
          id: v.id,
          sku: v.sku,
          title: v.title,
          size: v.size,
          colorName: v.colorName,
          colorHex: v.colorHex,
          regularPrice: Number(v.regularPrice),
          salePrice: Number(v.salePrice),
          weightGrams: v.weightGrams ?? null,
          isDefault: v.isDefault,
          inventory: v.inventory
            ? { quantityOnHand: v.inventory.quantityOnHand }
            : null,
        })),
      }))}
    />
  );
}
