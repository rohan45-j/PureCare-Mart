import { InventoryTransactionType } from "@prisma/client";
import { z } from "zod";
import { enforceSameOrigin } from "@/lib/auth/origin";
import { requireAdminPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { prisma } from "@/lib/db/prisma";
import { handleApiError, ok } from "@/lib/utils/api-response";
import { NotFoundError } from "@/lib/utils/errors";
import { getClientIp } from "@/lib/utils/rate-limit";
import { sanitizeRichHtml, slugify } from "@/lib/utils/sanitize";
import {
  productImageInputSchema,
  productVariantInputSchema,
} from "@/lib/validators/catalog";
import { recordAuditLog } from "@/services/audit.service";
import { toDecimal } from "@/services/coupon.service";
import { CACHE_TAGS, invalidateStorefrontCache } from "@/lib/cache/storefront-cache";

const updateProductSchema = z.object({
  title: z.string().trim().min(2).max(200).optional(),
  slug: z.string().trim().min(2).max(220).optional(),
  shortDescription: z.string().trim().max(500).optional().nullable(),
  descriptionHtml: z.string().optional().nullable(),
  categoryId: z.string().min(1).optional(),
  brandId: z.string().min(1).optional().nullable(),
  baseRegularPrice: z.coerce.number().positive().optional(),
  baseSalePrice: z.coerce.number().positive().optional(),
  weightGrams: z.coerce.number().int().min(0).max(500000).optional(),
  isActive: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
  metaTitle: z.string().trim().max(200).optional().nullable(),
  metaDescription: z.string().trim().max(500).optional().nullable(),
  images: z.array(productImageInputSchema).optional(),
  variants: z.array(productVariantInputSchema).optional(),
  homepageSectionIds: z.array(z.string().min(1)).optional(),
  relatedProductIds: z.array(z.string().min(1)).optional(),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdminPermission(PERMISSIONS.PRODUCTS_READ);
    const { id } = await context.params;
    const product = await prisma.product.findUnique({
      where: { id },
      include: {
        category: true,
        brand: true,
        images: { orderBy: { sortOrder: "asc" } },
        variants: { include: { inventory: true } },
        homepageSections: { include: { section: true } },
      },
    });
    if (!product) throw new NotFoundError("Product not found");
    return ok(product);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    enforceSameOrigin(request);
    const admin = await requireAdminPermission(PERMISSIONS.PRODUCTS_WRITE);
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateProductSchema.parse(body);

    const existing = await prisma.product.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError("Product not found");

    const updated = await prisma.$transaction(async (tx) => {
      if (parsed.homepageSectionIds) {
        await tx.homepageSectionProduct.deleteMany({ where: { productId: id } });
        await tx.homepageSectionProduct.createMany({
          data: parsed.homepageSectionIds.map((sectionId, idx) => ({
            productId: id,
            sectionId,
            sortOrder: idx,
          })),
        });
      }

      if (parsed.images) {
        await tx.productImage.deleteMany({ where: { productId: id } });
        if (parsed.images.length > 0) {
          await tx.productImage.createMany({
            data: parsed.images.map((img, idx) => ({
              productId: id,
              url: img.url,
              publicId: img.publicId ?? null,
              altText: img.altText ?? null,
              sortOrder: img.sortOrder ?? idx,
              isPrimary: img.isPrimary ?? idx === 0,
            })),
          });
        }
      }

      if (parsed.variants && parsed.variants.length > 0) {
        for (let i = 0; i < parsed.variants.length; i++) {
          const v = parsed.variants[i];
          if (v.id) {
            await tx.productVariant.update({
              where: { id: v.id },
              data: {
                sku: v.sku.trim(),
                title: v.title.trim(),
                size: v.size ?? null,
                colorName: v.colorName ?? null,
                colorHex: v.colorHex ?? null,
                colorSwatchUrl: v.colorSwatchUrl || null,
                regularPrice: toDecimal(v.regularPrice),
                salePrice: toDecimal(v.salePrice),
                weightGrams:
                  v.weightGrams !== undefined
                    ? v.weightGrams != null
                      ? Math.max(0, Math.round(v.weightGrams))
                      : null
                    : undefined,
                isDefault: v.isDefault ?? i === 0,
                isActive: v.isActive ?? true,
              },
            });
            const inv = await tx.inventory.findUnique({ where: { variantId: v.id } });
            if (inv && inv.quantityOnHand !== v.stockQty) {
              const delta = v.stockQty - inv.quantityOnHand;
              await tx.inventory.update({
                where: { id: inv.id },
                data: {
                  quantityOnHand: v.stockQty,
                  lowStockThreshold: v.lowStockThreshold,
                },
              });
              await tx.inventoryTransaction.create({
                data: {
                  inventoryId: inv.id,
                  variantId: v.id,
                  type: InventoryTransactionType.MANUAL_ADJUSTMENT,
                  quantityDelta: delta,
                  balanceAfter: v.stockQty,
                  referenceType: "PRODUCT_EDIT",
                  referenceId: id,
                  note: "Updated via product editor",
                  actorAdminId: admin.adminId,
                },
              });
            }
          } else {
            const createdVar = await tx.productVariant.create({
              data: {
                productId: id,
                sku: v.sku.trim(),
                title: v.title.trim(),
                size: v.size ?? null,
                colorName: v.colorName ?? null,
                colorHex: v.colorHex ?? null,
                colorSwatchUrl: v.colorSwatchUrl || null,
                regularPrice: toDecimal(v.regularPrice),
                salePrice: toDecimal(v.salePrice),
                weightGrams:
                  v.weightGrams != null ? Math.max(0, Math.round(v.weightGrams)) : null,
                isDefault: v.isDefault ?? i === 0,
                isActive: v.isActive ?? true,
              },
            });
            const inv = await tx.inventory.create({
              data: {
                variantId: createdVar.id,
                quantityOnHand: v.stockQty,
                lowStockThreshold: v.lowStockThreshold,
              },
            });
            if (v.stockQty > 0) {
              await tx.inventoryTransaction.create({
                data: {
                  inventoryId: inv.id,
                  variantId: createdVar.id,
                  type: InventoryTransactionType.INITIAL,
                  quantityDelta: v.stockQty,
                  balanceAfter: v.stockQty,
                  referenceType: "PRODUCT_EDIT",
                  referenceId: id,
                  note: "New variant initial stock",
                  actorAdminId: admin.adminId,
                },
              });
            }
          }
        }
      }

      return tx.product.update({
        where: { id },
        data: {
          ...(parsed.title ? { title: parsed.title } : {}),
          ...(parsed.slug ? { slug: slugify(parsed.slug) } : {}),
          ...(parsed.shortDescription !== undefined
            ? { shortDescription: parsed.shortDescription }
            : {}),
          ...(parsed.descriptionHtml !== undefined
            ? { descriptionHtml: sanitizeRichHtml(parsed.descriptionHtml) }
            : {}),
          ...(parsed.categoryId ? { categoryId: parsed.categoryId } : {}),
          ...(parsed.brandId !== undefined ? { brandId: parsed.brandId } : {}),
          ...(parsed.baseRegularPrice !== undefined
            ? { baseRegularPrice: toDecimal(parsed.baseRegularPrice) }
            : {}),
          ...(parsed.baseSalePrice !== undefined
            ? { baseSalePrice: toDecimal(parsed.baseSalePrice) }
            : {}),
          ...(parsed.weightGrams !== undefined
            ? { weightGrams: Math.max(0, Math.round(parsed.weightGrams)) }
            : {}),
          ...(parsed.isActive !== undefined ? { isActive: parsed.isActive } : {}),
          ...(parsed.isFeatured !== undefined
            ? { isFeatured: parsed.isFeatured }
            : {}),
          ...(parsed.metaTitle !== undefined
            ? { metaTitle: parsed.metaTitle }
            : {}),
          ...(parsed.metaDescription !== undefined
            ? { metaDescription: parsed.metaDescription }
            : {}),
          ...(parsed.relatedProductIds !== undefined
            ? {
                relatedProductIds: Array.from(
                  new Set(parsed.relatedProductIds.filter((rid) => rid !== id))
                ),
              }
            : {}),
        },
        include: {
          category: true,
          brand: true,
          images: { orderBy: { sortOrder: "asc" } },
          variants: { include: { inventory: true } },
        },
      });
    });

    await recordAuditLog({
      actorAdminId: admin.adminId,
      actorEmail: admin.email,
      action: "PRODUCT_UPDATED",
      entityType: "Product",
      entityId: id,
      beforeData: { title: existing.title, isActive: existing.isActive },
      afterData: { title: updated.title, isActive: updated.isActive },
      ipAddress: getClientIp(request),
    });

    invalidateStorefrontCache(
      [CACHE_TAGS.PRODUCTS, CACHE_TAGS.HOME],
      ["/", "/products", `/product/${updated.slug}`]
    );

    return ok(updated);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    enforceSameOrigin(request);
    const admin = await requireAdminPermission(PERMISSIONS.PRODUCTS_DELETE);
    const { id } = await context.params;

    const existing = await prisma.product.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError("Product not found");

    await prisma.product.delete({ where: { id } });

    invalidateStorefrontCache([CACHE_TAGS.PRODUCTS, CACHE_TAGS.HOME], ["/", "/products"]);

    await recordAuditLog({
      actorAdminId: admin.adminId,
      actorEmail: admin.email,
      action: "PRODUCT_DELETED",
      entityType: "Product",
      entityId: id,
      beforeData: { title: existing.title, slug: existing.slug },
      ipAddress: getClientIp(request),
    });

    return ok({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
