/**
 * Safe Idempotent Catalog, Homepage & Shipping Sync Script
 * Copies Categories, Brands, Products (with weights & images), Variants + Inventory,
 * Homepage Sections, and Shipping Zones/Methods from local DB (SOURCE_DATABASE_URL)
 * into a target PostgreSQL/Neon DB (TARGET_DATABASE_URL) using natural unique keys
 * (slug, sku, code) so existing orders, customers, and users on Neon are preserved.
 *
 * Usage:
 *   node --env-file=.env ./node_modules/tsx/dist/cli.mjs prisma/sync-to-neon.ts --dry-run
 *   $env:TARGET_DATABASE_URL="postgresql://..." ; node --env-file=.env ./node_modules/tsx/dist/cli.mjs prisma/sync-to-neon.ts
 */
import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";

function parseEnvFileUrl(filePath: string): string | undefined {
  if (!fs.existsSync(filePath)) return undefined;
  const raw = fs.readFileSync(filePath, "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const match = trimmed.match(/^DATABASE_URL\s*=\s*(.+)$/);
    if (match) {
      return match[1].trim().replace(/^["']|["']$/g, "");
    }
  }
  return undefined;
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const sourceUrl = process.env.SOURCE_DATABASE_URL || process.env.DATABASE_URL;
  const targetUrl =
    process.env.TARGET_DATABASE_URL ||
    parseEnvFileUrl(path.join(process.cwd(), ".env.local.neon-backup"));

  if (!sourceUrl) {
    throw new Error("Missing SOURCE_DATABASE_URL (or DATABASE_URL in .env).");
  }
  if (!targetUrl) {
    throw new Error(
      "Missing TARGET_DATABASE_URL. Pass $env:TARGET_DATABASE_URL or ensure .env.local.neon-backup exists."
    );
  }
  if (sourceUrl === targetUrl) {
    throw new Error("Source and Target DATABASE_URL are identical. Aborting.");
  }

  const src = new PrismaClient({ datasources: { db: { url: sourceUrl } } });
  const dst = new PrismaClient({ datasources: { db: { url: targetUrl } } });

  try {
    const [brands, categories, products, sections, zones] = await Promise.all([
      src.brand.findMany({ orderBy: { sortOrder: "asc" } }),
      src.category.findMany({ orderBy: [{ parentId: "asc" }, { sortOrder: "asc" }] }),
      src.product.findMany({
        include: {
          category: { select: { slug: true } },
          brand: { select: { slug: true } },
          images: { orderBy: { sortOrder: "asc" } },
          variants: {
            orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
            include: { inventory: true },
          },
          homepageSections: {
            include: { section: { select: { slug: true } } },
          },
        },
      }),
      src.homepageSection.findMany({ orderBy: { sortOrder: "asc" } }),
      src.shippingZone.findMany({
        orderBy: { sortOrder: "asc" },
        include: { methods: { orderBy: { sortOrder: "asc" } } },
      }),
    ]);

    const totalVariants = products.reduce((sum, p) => sum + p.variants.length, 0);
    const totalMethods = zones.reduce((sum, z) => sum + z.methods.length, 0);

    if (dryRun) {
      const [dstCats, dstBrands, dstProds, dstVars, dstOrders] = await Promise.all([
        dst.category.count(),
        dst.brand.count(),
        dst.product.count(),
        dst.productVariant.count(),
        dst.order.count(),
      ]);
      console.log(
        JSON.stringify(
          {
            mode: "DRY_RUN",
            source: {
              brands: brands.length,
              categories: categories.length,
              products: products.length,
              variants: totalVariants,
              sections: sections.length,
              zones: zones.length,
              methods: totalMethods,
            },
            targetBefore: {
              categories: dstCats,
              brands: dstBrands,
              products: dstProds,
              variants: dstVars,
              preservedOrders: dstOrders,
            },
          },
          null,
          2
        )
      );
      return;
    }

    // 1. Sync Brands
    const dstBrandBySlug = new Map<string, string>();
    for (const b of brands) {
      const saved = await dst.brand.upsert({
        where: { slug: b.slug },
        update: {
          name: b.name,
          logoUrl: b.logoUrl,
          description: b.description,
          isActive: b.isActive,
          isFeatured: b.isFeatured,
          sortOrder: b.sortOrder,
        },
        create: {
          name: b.name,
          slug: b.slug,
          logoUrl: b.logoUrl,
          description: b.description,
          isActive: b.isActive,
          isFeatured: b.isFeatured,
          sortOrder: b.sortOrder,
        },
      });
      dstBrandBySlug.set(b.slug, saved.id);
    }

    // 2. Sync Categories (parents first, then children)
    const dstCatBySlug = new Map<string, string>();
    const parentCats = categories.filter((c) => !c.parentId);
    const childCats = categories.filter((c) => Boolean(c.parentId));
    const srcCatSlugById = new Map(categories.map((c) => [c.id, c.slug]));

    for (const c of [...parentCats, ...childCats]) {
      const parentSlug = c.parentId ? srcCatSlugById.get(c.parentId) : null;
      const dstParentId = parentSlug ? (dstCatBySlug.get(parentSlug) ?? null) : null;
      const saved = await dst.category.upsert({
        where: { slug: c.slug },
        update: {
          name: c.name,
          parentId: dstParentId,
          iconUrl: c.iconUrl,
          description: c.description,
          isActive: c.isActive,
          isFeatured: c.isFeatured,
          sortOrder: c.sortOrder,
        },
        create: {
          name: c.name,
          slug: c.slug,
          parentId: dstParentId,
          iconUrl: c.iconUrl,
          description: c.description,
          isActive: c.isActive,
          isFeatured: c.isFeatured,
          sortOrder: c.sortOrder,
        },
      });
      dstCatBySlug.set(c.slug, saved.id);
    }

    // 3. Sync Homepage Sections
    const dstSectionBySlug = new Map<string, string>();
    for (const s of sections) {
      const saved = await dst.homepageSection.upsert({
        where: { slug: s.slug },
        update: {
          title: s.title,
          subtitle: s.subtitle,
          hasCountdown: s.hasCountdown,
          countdownEndsAt: s.countdownEndsAt,
          sortOrder: s.sortOrder,
          maxItems: s.maxItems,
          isActive: s.isActive,
        },
        create: {
          title: s.title,
          slug: s.slug,
          subtitle: s.subtitle,
          hasCountdown: s.hasCountdown,
          countdownEndsAt: s.countdownEndsAt,
          sortOrder: s.sortOrder,
          maxItems: s.maxItems,
          isActive: s.isActive,
        },
      });
      dstSectionBySlug.set(s.slug, saved.id);
    }

    // 4. Sync Products, Images, Variants & Inventory
    let syncedProducts = 0;
    let syncedVariants = 0;

    for (const p of products) {
      const dstCategoryId = dstCatBySlug.get(p.category.slug);
      if (!dstCategoryId) continue;
      const dstBrandId = p.brand ? (dstBrandBySlug.get(p.brand.slug) ?? null) : null;

      const savedProd = await dst.product.upsert({
        where: { slug: p.slug },
        update: {
          title: p.title,
          shortDescription: p.shortDescription,
          descriptionHtml: p.descriptionHtml,
          categoryId: dstCategoryId,
          brandId: dstBrandId,
          baseRegularPrice: p.baseRegularPrice,
          baseSalePrice: p.baseSalePrice,
          weightGrams: p.weightGrams,
          ratingAvg: p.ratingAvg,
          reviewCount: p.reviewCount,
          isActive: p.isActive,
          isFeatured: p.isFeatured,
          metaTitle: p.metaTitle,
          metaDescription: p.metaDescription,
          relatedProductIds: p.relatedProductIds,
        },
        create: {
          title: p.title,
          slug: p.slug,
          shortDescription: p.shortDescription,
          descriptionHtml: p.descriptionHtml,
          categoryId: dstCategoryId,
          brandId: dstBrandId,
          baseRegularPrice: p.baseRegularPrice,
          baseSalePrice: p.baseSalePrice,
          weightGrams: p.weightGrams,
          ratingAvg: p.ratingAvg,
          reviewCount: p.reviewCount,
          isActive: p.isActive,
          isFeatured: p.isFeatured,
          metaTitle: p.metaTitle,
          metaDescription: p.metaDescription,
          relatedProductIds: p.relatedProductIds,
        },
      });
      syncedProducts++;

      // Refresh product images cleanly
      await dst.productImage.deleteMany({ where: { productId: savedProd.id } });
      if (p.images.length > 0) {
        await dst.productImage.createMany({
          data: p.images.map((img, idx) => ({
            productId: savedProd.id,
            url: img.url,
            publicId: img.publicId,
            altText: img.altText,
            sortOrder: img.sortOrder ?? idx,
            isPrimary: img.isPrimary ?? idx === 0,
          })),
        });
      }

      // Upsert each variant by unique SKU + Inventory
      for (const v of p.variants) {
        const savedVar = await dst.productVariant.upsert({
          where: { sku: v.sku },
          update: {
            productId: savedProd.id,
            title: v.title,
            size: v.size,
            colorName: v.colorName,
            colorHex: v.colorHex,
            colorSwatchUrl: v.colorSwatchUrl,
            regularPrice: v.regularPrice,
            salePrice: v.salePrice,
            weightGrams: v.weightGrams,
            isDefault: v.isDefault,
            isActive: v.isActive,
          },
          create: {
            productId: savedProd.id,
            sku: v.sku,
            title: v.title,
            size: v.size,
            colorName: v.colorName,
            colorHex: v.colorHex,
            colorSwatchUrl: v.colorSwatchUrl,
            regularPrice: v.regularPrice,
            salePrice: v.salePrice,
            weightGrams: v.weightGrams,
            isDefault: v.isDefault,
            isActive: v.isActive,
          },
        });
        syncedVariants++;

        await dst.inventory.upsert({
          where: { variantId: savedVar.id },
          update: {
            quantityOnHand: v.inventory?.quantityOnHand ?? 25,
            lowStockThreshold: v.inventory?.lowStockThreshold ?? 5,
          },
          create: {
            variantId: savedVar.id,
            quantityOnHand: v.inventory?.quantityOnHand ?? 25,
            lowStockThreshold: v.inventory?.lowStockThreshold ?? 5,
          },
        });
      }

      // Refresh homepage section links for this product
      await dst.homepageSectionProduct.deleteMany({
        where: { productId: savedProd.id },
      });
      for (const link of p.homepageSections) {
        const dstSecId = dstSectionBySlug.get(link.section.slug);
        if (dstSecId) {
          await dst.homepageSectionProduct.create({
            data: {
              productId: savedProd.id,
              sectionId: dstSecId,
              sortOrder: link.sortOrder,
            },
          });
        }
      }
    }

    // 5. Sync Shipping Zones & Methods (preserving weight rates)
    for (const z of zones) {
      const savedZone = await dst.shippingZone.upsert({
        where: { code: z.code },
        update: {
          name: z.name,
          isDefault: z.isDefault,
          isActive: z.isActive,
          sortOrder: z.sortOrder,
        },
        create: {
          name: z.name,
          code: z.code,
          isDefault: z.isDefault,
          isActive: z.isActive,
          sortOrder: z.sortOrder,
        },
      });

      for (const m of z.methods) {
        await dst.shippingMethod.upsert({
          where: { code: m.code },
          update: {
            shippingZoneId: savedZone.id,
            name: m.name,
            fee: m.fee,
            baseWeightGrams: m.baseWeightGrams,
            weightStepGrams: m.weightStepGrams,
            extraWeightFee: m.extraWeightFee,
            maxWeightGrams: m.maxWeightGrams,
            freeShippingMin: m.freeShippingMin,
            estimatedDays: m.estimatedDays,
            isDefault: m.isDefault,
            isActive: m.isActive,
            sortOrder: m.sortOrder,
          },
          create: {
            shippingZoneId: savedZone.id,
            name: m.name,
            code: m.code,
            fee: m.fee,
            baseWeightGrams: m.baseWeightGrams,
            weightStepGrams: m.weightStepGrams,
            extraWeightFee: m.extraWeightFee,
            maxWeightGrams: m.maxWeightGrams,
            freeShippingMin: m.freeShippingMin,
            estimatedDays: m.estimatedDays,
            isDefault: m.isDefault,
            isActive: m.isActive,
            sortOrder: m.sortOrder,
          },
        });
      }
    }

    const [dstProds, dstVars, dstOrders] = await Promise.all([
      dst.product.count(),
      dst.productVariant.count(),
      dst.order.count(),
    ]);

    console.log(
      JSON.stringify(
        {
          mode: "SYNCED",
          syncedProducts,
          syncedVariants,
          targetTotals: { products: dstProds, variants: dstVars, preservedOrders: dstOrders },
        },
        null,
        2
      )
    );
  } finally {
    await Promise.all([src.$disconnect(), dst.$disconnect()]);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
