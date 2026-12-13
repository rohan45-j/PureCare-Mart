import { revalidatePath, revalidateTag } from "next/cache";

export const CACHE_TAGS = {
  BOOTSTRAP: "storefront:bootstrap",
  HOME: "storefront:home",
  CATEGORIES: "storefront:categories",
  BRANDS: "storefront:brands",
  PRODUCTS: "storefront:products",
  PAGES: "storefront:pages",
} as const;

export type CacheTagValue = (typeof CACHE_TAGS)[keyof typeof CACHE_TAGS];

export function invalidateStorefrontCache(
  tags: CacheTagValue[],
  paths: string[] = ["/"]
) {
  for (const tag of tags) {
    try {
      revalidateTag(tag, { expire: 0 });
    } catch {
      // Safe no-op outside Next.js server request context (e.g. unit tests)
    }
  }

  for (const p of paths) {
    try {
      revalidatePath(p);
    } catch {
      // Safe no-op outside Next.js server request context
    }
  }
}
