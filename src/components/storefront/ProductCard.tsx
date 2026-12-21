"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Heart, Scale, ShoppingCart, Star } from "lucide-react";
import { formatWeight } from "@/lib/shipping/weight-and-location";
import { calcDiscountPercent, formatBdt } from "@/lib/utils/format";
import { useLocale } from "@/components/i18n/LocaleProvider";
import type { ProductCardData } from "./QuickViewModal";
import { SafeImage } from "./SafeImage";
import { useStorefront } from "./StorefrontProviders";

export { type ProductCardData } from "./QuickViewModal";

export function ProductCard({ product }: { product: ProductCardData }) {
  const router = useRouter();
  const { addToCart, toggleWishlist, wishlistIds } = useStorefront();
  const { locale, t } = useLocale();
  const [adding, setAdding] = useState(false);

  const defaultVariant = product.variants[0];
  const regPrice = Number(
    defaultVariant?.regularPrice ?? product.baseRegularPrice
  );
  const salePrice = Number(defaultVariant?.salePrice ?? product.baseSalePrice);
  const discountPct = calcDiscountPercent(regPrice, salePrice);

  const totalStock = product.variants.reduce(
    (sum, v) => sum + (v.inventory?.quantityOnHand ?? 0),
    0
  );
  const inStock = totalStock > 0;
  const wishlisted = wishlistIds.has(product.id);
  const rating = Math.round(Number(product.ratingAvg ?? 0));
  const unitWeightGrams = Math.max(
    0,
    Number(defaultVariant?.weightGrams ?? product.weightGrams ?? 0)
  );

  async function handleAddToCart(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!defaultVariant || !inStock) return;
    setAdding(true);
    await addToCart(defaultVariant.id, 1);
    setAdding(false);
  }

  async function handleOrderNow(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!defaultVariant || !inStock) return;
    setAdding(true);
    const ok = await addToCart(defaultVariant.id, 1, { openDrawer: false });
    setAdding(false);
    if (ok) {
      router.push("/checkout");
    }
  }

  return (
    <article className="group relative flex flex-col justify-between overflow-hidden rounded-[14px] border border-[var(--shop-card-border,#EBEBEB)] bg-[var(--shop-card-bg,#FFFFFF)] transition-all duration-300 ease-out hover:-translate-y-1 hover:border-[var(--shop-card-hover-border,#F05C4F)] hover:ring-1 hover:ring-[var(--shop-card-hover-border,#F05C4F)] hover:shadow-[0_12px_28px_-8px_rgba(15,23,42,0.12)]">
      {/* Top Badges, Wishlist Heart & Image */}
      <div className="relative">
        {discountPct > 0 && (
          <span className="absolute left-0 top-0 z-10 rounded-br-[18px] rounded-tl-[14px] bg-[var(--shop-offer-badge,#128C7E)] px-3 py-1 text-[11px] font-bold text-white">
            -{discountPct}% {locale === "bn" ? "ছাড়" : "OFF"}
          </span>
        )}

        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            void toggleWishlist(product.id);
          }}
          aria-label={wishlisted ? "Remove from wishlist" : "Add to wishlist"}
          className="absolute right-3 top-2.5 z-10 flex h-7 w-7 items-center justify-center text-[var(--shop-heart-color,#128C7E)] transition-transform duration-200 hover:scale-115 active:scale-90"
        >
          <Heart
            className={`h-5 w-5 ${
              wishlisted
                ? "fill-[var(--shop-heart-active,#F05C4F)] text-[var(--shop-heart-active,#F05C4F)]"
                : "text-[var(--shop-heart-color,#128C7E)]"
            }`}
          />
        </button>

        <Link href={`/product/${product.slug}`} className="block overflow-hidden rounded-t-[14px]">
          <div className="relative aspect-square w-full overflow-hidden bg-[var(--shop-card-bg,#FFFFFF)] p-3 pt-7 transition-colors duration-300 group-hover:bg-slate-50/60">
            <SafeImage
              src={product.images[0]?.url}
              alt={product.images[0]?.altText || product.title}
              className="h-full w-full object-contain will-change-transform transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.18]"
            />
          </div>
        </Link>
      </div>

      {/* Product Info */}
      <div className="flex flex-1 flex-col justify-between px-3.5 pb-3.5 pt-1">
        <div>
          <Link href={`/product/${product.slug}`}>
            <h3 className="line-clamp-2 min-h-[40px] text-[13.5px] font-bold leading-[20px] text-[#111827] transition-colors group-hover:text-[var(--shop-card-hover-border,#F05C4F)] sm:text-[14px]">
              {product.title}
            </h3>
          </Link>

          {/* Rating + Weight Row */}
          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex items-center gap-0.5">
              {[1, 2, 3, 4, 5].map((star) => (
                <Star
                  key={star}
                  className={`h-3.5 w-3.5 ${
                    star <= rating
                      ? "fill-amber-400 text-amber-400"
                      : "text-amber-400"
                  }`}
                />
              ))}
              <span className="ml-1 text-[11px] font-medium text-slate-600">
                ({product.reviewCount})
              </span>
            </div>
            {unitWeightGrams > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                <Scale className="h-2.5 w-2.5 text-[#128C7E]" />
                {formatWeight(unitWeightGrams)}
              </span>
            )}
          </div>
        </div>

        {/* Price + Cart Button + Order Now CTA */}
        <div className="mt-2.5">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex items-baseline gap-1.5">
              <span className="whitespace-nowrap text-[16px] font-extrabold leading-5 text-[var(--shop-primary,#F05C4F)] sm:text-[18px] sm:leading-6">
                {formatBdt(salePrice)}
              </span>
              {regPrice > salePrice && (
                <span className="whitespace-nowrap text-[11px] font-medium text-slate-400 line-through sm:text-[12px]">
                  {formatBdt(regPrice)}
                </span>
              )}
            </div>

            {inStock && (
              <button
                type="button"
                disabled={adding}
                onClick={handleAddToCart}
                aria-label="Add to cart"
                className="flex h-[32px] shrink-0 cursor-pointer items-center justify-center gap-1 rounded-[4px] bg-[var(--shop-primary,#F05C4F)] px-2.5 text-xs font-semibold text-white transition-all duration-200 hover:bg-[var(--shop-primary-hover,#df4d40)] hover:shadow-sm active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <ShoppingCart className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{t("catalog.addToCart")}</span>
              </button>
            )}
          </div>

          <button
            type="button"
            disabled={!inStock || adding}
            onClick={handleOrderNow}
            className={`mt-2.5 flex h-[38px] w-full items-center justify-center rounded-[5px] text-[14px] font-semibold transition-all duration-200 sm:text-[15px] ${
              inStock
                ? "cursor-pointer bg-[var(--shop-secondary,#128C7E)] text-white hover:bg-[var(--shop-secondary-hover,#0e7367)] hover:shadow-sm active:scale-[0.98]"
                : "cursor-not-allowed bg-[#F1F3F5] text-slate-600"
            }`}
          >
            {inStock ? t("catalog.orderNow") : t("catalog.outOfStock")}
          </button>
        </div>
      </div>
    </article>
  );
}
