import { InventoryTransactionType, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { ConflictError, NotFoundError } from "@/lib/utils/errors";
import { sanitizeRichHtml, slugify } from "@/lib/utils/sanitize";
import { toDecimal } from "./coupon.service";

export async function listPublicCategories() {
  return prisma.category.findMany({
    where: { isActive: true, parentId: null },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: {
      children: {
        where: { isActive: true },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      },
      _count: { select: { products: { where: { isActive: true } } } },
    },
  });
}

export async function listPublicBrands() {
  return prisma.brand.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: {
      _count: { select: { products: { where: { isActive: true } } } },
    },
  });
}

export interface ProductQueryFilters {
  q?: string;
  categorySlug?: string;
  brandSlug?: string;
  sectionSlug?: string;
  minPrice?: number;
  maxPrice?: number;
  inStockOnly?: boolean;
  sort?: "newest" | "price_asc" | "price_desc" | "popular";
  skip: number;
  limit: number;
}

export async function queryPublicProducts(filters: ProductQueryFilters) {
  const andConditions: Prisma.ProductWhereInput[] = [{ isActive: true }];

  if (filters.q) {
    const q = filters.q.trim();
    andConditions.push({
      OR: [
        { title: { contains: q, mode: "insensitive" } },
        { shortDescription: { contains: q, mode: "insensitive" } },
        { brand: { name: { contains: q, mode: "insensitive" } } },
        { category: { name: { contains: q, mode: "insensitive" } } },
      ],
    });
  }

  if (filters.categorySlug) {
    const category = await prisma.category.findUnique({
      where: { slug: filters.categorySlug },
      include: { children: { select: { id: true } } },
    });
    if (category) {
      const catIds = [category.id, ...category.children.map((c) => c.id)];
      andConditions.push({ categoryId: { in: catIds } });
    } else {
      return { items: [], total: 0 };
    }
  }

  if (filters.brandSlug) {
    andConditions.push({ brand: { slug: filters.brandSlug } });
  }

  if (filters.sectionSlug) {
    andConditions.push({
      homepageSections: {
        some: { section: { slug: filters.sectionSlug, isActive: true } },
      },
    });
  }

  if (filters.minPrice !== undefined && Number.isFinite(filters.minPrice)) {
    andConditions.push({ baseSalePrice: { gte: toDecimal(filters.minPrice) } });
  }

  if (filters.maxPrice !== undefined && Number.isFinite(filters.maxPrice)) {
    andConditions.push({ baseSalePrice: { lte: toDecimal(filters.maxPrice) } });
  }

  if (filters.inStockOnly) {
    andConditions.push({
      variants: {
        some: {
          isActive: true,
          inventory: { quantityOnHand: { gt: 0 } },
        },
      },
    });
  }

  const where: Prisma.ProductWhereInput = { AND: andConditions };

  let orderBy: Prisma.ProductOrderByWithRelationInput[] = [{ createdAt: "desc" }];
  if (filters.sort === "price_asc") orderBy = [{ baseSalePrice: "asc" }];
  else if (filters.sort === "price_desc") orderBy = [{ baseSalePrice: "desc" }];
  else if (filters.sort === "popular") {
    orderBy = [{ reviewCount: "desc" }, { ratingAvg: "desc" }];
  }

  const [items, total] = await Promise.all([
    prisma.product.findMany({
      where,
      orderBy,
      skip: filters.skip,
      take: filters.limit,
      include: {
        category: { select: { id: true, name: true, slug: true } },
        brand: { select: { id: true, name: true, slug: true } },
        images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }], take: 2 },
        variants: {
          where: { isActive: true },
          orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
          include: { inventory: true },
        },
      },
    }),
    prisma.product.count({ where }),
  ]);

  return { items, total };
}

export async function getPublicProductBySlug(slug: string) {
  const product = await prisma.product.findFirst({
    where: { slug, isActive: true },
    include: {
      category: {
        include: { parent: { select: { id: true, name: true, slug: true } } },
      },
      brand: true,
      images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }] },
      variants: {
        where: { isActive: true },
        orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
        include: { inventory: true },
      },
      reviews: {
        where: { status: "APPROVED" },
        orderBy: { createdAt: "desc" },
        take: 20,
      },
    },
  });

  if (!product) {
    throw new NotFoundError("Product not found");
  }

  const relatedLimit = 10;
  const relatedSelectInclude = {
    category: { select: { name: true, slug: true } },
    images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }], take: 1 },
    variants: {
      where: { isActive: true },
      orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
      include: { inventory: true },
    },
  } satisfies Prisma.ProductInclude;

  type RelatedProductPayload = Prisma.ProductGetPayload<{
    include: typeof relatedSelectInclude;
  }>;

  const pickedIds = (product.relatedProductIds ?? []).filter(
    (rid) => rid && rid !== product.id
  );

  const collected: RelatedProductPayload[] = [];
  const seenIds = new Set<string>([product.id]);

  // 1. Admin-curated related products (preserving admin order)
  if (pickedIds.length > 0) {
    const manualItems = await prisma.product.findMany({
      where: {
        isActive: true,
        id: { in: pickedIds },
      },
      include: relatedSelectInclude,
    });
    const byId = new Map(manualItems.map((m) => [m.id, m]));
    for (const rid of pickedIds) {
      const match = byId.get(rid);
      if (match && !seenIds.has(match.id) && collected.length < relatedLimit) {
        seenIds.add(match.id);
        collected.push(match);
      }
    }
  }

  // 2. Smart fallback: same category -> sibling/parent category -> same brand -> store catalog
  const fallbackWhereBuckets: Prisma.ProductWhereInput[] = [
    { categoryId: product.categoryId },
    ...(product.category?.parent?.id
      ? [
          {
            OR: [
              { categoryId: product.category.parent.id },
              { category: { parentId: product.category.parent.id } },
            ],
          },
        ]
      : []),
    ...(product.brandId ? [{ brandId: product.brandId }] : []),
    {},
  ];

  for (const bucketWhere of fallbackWhereBuckets) {
    if (collected.length >= relatedLimit) break;
    const more = await prisma.product.findMany({
      where: {
        isActive: true,
        id: { notIn: Array.from(seenIds) },
        ...bucketWhere,
      },
      take: relatedLimit - collected.length,
      orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
      include: relatedSelectInclude,
    });
    for (const item of more) {
      if (!seenIds.has(item.id) && collected.length < relatedLimit) {
        seenIds.add(item.id);
        collected.push(item);
      }
    }
  }

  return { product, relatedProducts: collected };
}

export async function createProductWithVariants(params: {
  title: string;
  slug?: string;
  shortDescription?: string | null;
  descriptionHtml?: string | null;
  categoryId: string;
  brandId?: string | null;
  baseRegularPrice: number;
  baseSalePrice: number;
  weightGrams?: number;
  isActive: boolean;
  isFeatured: boolean;
  metaTitle?: string | null;
  metaDescription?: string | null;
  images: Array<{
    url: string;
    publicId?: string | null;
    altText?: string | null;
    sortOrder: number;
    isPrimary: boolean;
  }>;
  variants: Array<{
    sku: string;
    title: string;
    size?: string | null;
    colorName?: string | null;
    colorHex?: string | null;
    colorSwatchUrl?: string | null;
    regularPrice: number;
    salePrice: number;
    weightGrams?: number | null;
    stockQty: number;
    lowStockThreshold: number;
    isDefault: boolean;
    isActive: boolean;
  }>;
  homepageSectionIds: string[];
  relatedProductIds?: string[];
  actorAdminId: string;
}) {
  const finalSlug = slugify(params.slug || params.title);
  if (!finalSlug) throw new ConflictError("Valid product slug is required");

  const existing = await prisma.product.findUnique({ where: { slug: finalSlug } });
  if (existing) throw new ConflictError("Product slug already exists");

  const safeHtml = sanitizeRichHtml(params.descriptionHtml);

  return prisma.$transaction(async (tx) => {
    const product = await tx.product.create({
      data: {
        title: params.title.trim(),
        slug: finalSlug,
        shortDescription: params.shortDescription ?? null,
        descriptionHtml: safeHtml || null,
        categoryId: params.categoryId,
        brandId: params.brandId ?? null,
        baseRegularPrice: toDecimal(params.baseRegularPrice),
        baseSalePrice: toDecimal(params.baseSalePrice),
        weightGrams: Math.max(0, Math.round(params.weightGrams ?? 0)),
        isActive: params.isActive,
        isFeatured: params.isFeatured,
        metaTitle: params.metaTitle ?? null,
        metaDescription: params.metaDescription ?? null,
        relatedProductIds: params.relatedProductIds ?? [],
        images: {
          create: params.images.map((img, idx) => ({
            url: img.url,
            publicId: img.publicId ?? null,
            altText: img.altText ?? null,
            sortOrder: img.sortOrder ?? idx,
            isPrimary: img.isPrimary ?? idx === 0,
          })),
        },
        homepageSections: {
          create: params.homepageSectionIds.map((sectionId, idx) => ({
            sectionId,
            sortOrder: idx,
          })),
        },
      },
    });

    for (let i = 0; i < params.variants.length; i++) {
      const v = params.variants[i];
      const variant = await tx.productVariant.create({
        data: {
          productId: product.id,
          sku: v.sku.trim(),
          title: v.title.trim(),
          size: v.size ?? null,
          colorName: v.colorName ?? null,
          colorHex: v.colorHex ?? null,
          colorSwatchUrl: v.colorSwatchUrl || null,
          regularPrice: toDecimal(v.regularPrice),
          salePrice: toDecimal(v.salePrice),
          weightGrams: v.weightGrams != null ? Math.max(0, Math.round(v.weightGrams)) : null,
          isDefault: v.isDefault ?? i === 0,
          isActive: v.isActive ?? true,
        },
      });

      const inventory = await tx.inventory.create({
        data: {
          variantId: variant.id,
          quantityOnHand: v.stockQty,
          lowStockThreshold: v.lowStockThreshold,
        },
      });

      if (v.stockQty > 0) {
        await tx.inventoryTransaction.create({
          data: {
            inventoryId: inventory.id,
            variantId: variant.id,
            type: InventoryTransactionType.INITIAL,
            quantityDelta: v.stockQty,
            balanceAfter: v.stockQty,
            referenceType: "PRODUCT_CREATE",
            referenceId: product.id,
            note: "Initial product variant stock",
            actorAdminId: params.actorAdminId,
          },
        });
      }
    }

    return tx.product.findUniqueOrThrow({
      where: { id: product.id },
      include: {
        category: true,
        brand: true,
        images: { orderBy: { sortOrder: "asc" } },
        variants: { include: { inventory: true } },
        homepageSections: { include: { section: true } },
      },
    });
  });
}
