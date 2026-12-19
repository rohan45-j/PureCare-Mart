import { z } from "zod";

const catalogMediaUrl = z
  .string()
  .trim()
  .refine(
    (val) => val.startsWith("/") || /^https?:\/\//i.test(val),
    "Must be a valid http(s) URL or /uploads/ path"
  );

export const categoryInputSchema = z.object({
  name: z.string().trim().min(2).max(100),
  slug: z.string().trim().min(2).max(120).optional(),
  parentId: z.string().min(1).optional().nullable(),
  iconUrl: catalogMediaUrl.optional().nullable().or(z.literal("")),
  description: z.string().trim().max(500).optional().nullable(),
  sortOrder: z.coerce.number().int().min(0).optional().default(0),
  isActive: z.boolean().optional().default(true),
  isFeatured: z.boolean().optional().default(false),
});

export const brandInputSchema = z.object({
  name: z.string().trim().min(2).max(100),
  slug: z.string().trim().min(2).max(120).optional(),
  logoUrl: catalogMediaUrl.optional().nullable().or(z.literal("")),
  description: z.string().trim().max(500).optional().nullable(),
  sortOrder: z.coerce.number().int().min(0).optional().default(0),
  isActive: z.boolean().optional().default(true),
  isFeatured: z.boolean().optional().default(false),
});

export const productVariantInputSchema = z
  .object({
    id: z.string().optional(),
    sku: z.string().trim().min(2).max(64),
    title: z.string().trim().min(1).max(120),
    size: z.string().trim().max(50).optional().nullable(),
    colorName: z.string().trim().max(50).optional().nullable(),
    colorHex: z.string().trim().max(20).optional().nullable(),
    colorSwatchUrl: catalogMediaUrl.optional().nullable().or(z.literal("")),
    regularPrice: z.coerce.number().positive(),
    salePrice: z.coerce.number().positive(),
    weightGrams: z.coerce.number().int().min(0).max(500000).optional().nullable(),
    stockQty: z.coerce.number().int().min(0).default(0),
    lowStockThreshold: z.coerce.number().int().min(0).default(5),
    isDefault: z.boolean().optional().default(false),
    isActive: z.boolean().optional().default(true),
  })
  .refine((v) => v.salePrice <= v.regularPrice, {
    message: "Sale price cannot exceed regular price",
    path: ["salePrice"],
  });

export const productImageInputSchema = z.object({
  url: catalogMediaUrl,
  publicId: z.string().trim().optional().nullable(),
  altText: z.string().trim().max(200).optional().nullable(),
  sortOrder: z.coerce.number().int().min(0).optional().default(0),
  isPrimary: z.boolean().optional().default(false),
});

export const productInputSchema = z
  .object({
    title: z.string().trim().min(2).max(200),
    slug: z.string().trim().min(2).max(220).optional(),
    shortDescription: z.string().trim().max(500).optional().nullable(),
    descriptionHtml: z.string().optional().nullable(),
    categoryId: z.string().min(1),
    brandId: z.string().min(1).optional().nullable(),
    baseRegularPrice: z.coerce.number().positive(),
    baseSalePrice: z.coerce.number().positive(),
    weightGrams: z.coerce.number().int().min(0).max(500000).optional().default(0),
    isActive: z.boolean().optional().default(true),
    isFeatured: z.boolean().optional().default(false),
    metaTitle: z.string().trim().max(200).optional().nullable(),
    metaDescription: z.string().trim().max(500).optional().nullable(),
    images: z.array(productImageInputSchema).default([]),
    variants: z.array(productVariantInputSchema).min(1, "At least one variant is required"),
    homepageSectionIds: z.array(z.string().min(1)).default([]),
    relatedProductIds: z.array(z.string().min(1)).default([]),
  })
  .refine((p) => p.baseSalePrice <= p.baseRegularPrice, {
    message: "Base sale price cannot exceed base regular price",
    path: ["baseSalePrice"],
  });

export const inventoryAdjustSchema = z.object({
  variantId: z.string().min(1),
  quantityDelta: z.coerce
    .number()
    .int()
    .refine((n) => n !== 0, "Adjustment delta cannot be zero"),
  type: z
    .enum(["RESTOCK", "MANUAL_ADJUSTMENT", "INITIAL"])
    .default("MANUAL_ADJUSTMENT"),
  note: z.string().trim().min(2, "Reason note is required").max(300),
  lowStockThreshold: z.coerce.number().int().min(0).optional(),
});
