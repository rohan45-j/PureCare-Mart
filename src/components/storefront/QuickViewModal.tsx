"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Check, Minus, Plus, Scale, ShoppingCart, X } from "lucide-react";
import { formatWeight } from "@/lib/shipping/weight-and-location";
import { calcDiscountPercent, formatBdt } from "@/lib/utils/format";
import { SafeImage } from "./SafeImage";
import { useStorefront } from "./StorefrontProviders";

export interface ProductCardData {
  id: string;
  title: string;
  slug: string;
  shortDescription?: string | null;
  baseRegularPrice: number | string;
  baseSalePrice: number | string;
  weightGrams?: number;
  ratingAvg: number | string;
  reviewCount: number;
  category?: { name: string; slug: string } | null;
  images: Array<{ url: string; altText?: string | null }>;
  variants: Array<{
    id: string;
    sku: string;
    title: string;
    size?: string | null;
    colorName?: string | null;
    colorHex?: string | null;
    regularPrice: number | string;
    salePrice: number | string;
    weightGrams?: number | null;
    isDefault?: boolean;
    inventory?: { quantityOnHand: number; lowStockThreshold?: number } | null;
  }>;
}

export function QuickViewModal({
  product,
  onClose,
}: {
  product: ProductCardData;
  onClose: () => void;
}) {
  const { addToCart } = useStorefront();
  const [selectedVariantId, setSelectedVariantId] = useState<string>(
    product.variants[0]?.id ?? ""
  );
  const [qty, setQty] = useState(1);
  const [busy, setBusy] = useState(false);

  const variant =
    product.variants.find((v) => v.id === selectedVariantId) ??
    product.variants[0];

  const stock = variant?.inventory?.quantityOnHand ?? 0;
  const regPrice = Number(variant?.regularPrice ?? product.baseRegularPrice);
  const salePrice = Number(variant?.salePrice ?? product.baseSalePrice);
  const discountPct = calcDiscountPercent(regPrice, salePrice);
  const unitWeightGrams = Math.max(
    0,
    Number(variant?.weightGrams ?? product.weightGrams ?? 0)
  );

  async function handleAdd() {
    if (!variant || stock <= 0) return;
    setBusy(true);
    const ok = await addToCart(variant.id, qty);
    setBusy(false);
    if (ok) onClose();
  }

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50 p-4">
      <div className="relative grid w-full max-w-2xl grid-cols-1 gap-6 rounded-2xl bg-white p-5 shadow-2xl md:grid-cols-2 md:p-6">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close quick view"
          className="absolute right-3.5 top-3.5 rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="relative aspect-square overflow-hidden rounded-xl border border-slate-200 bg-white">
          {discountPct > 0 && (
            <span className="absolute left-3 top-3 z-10 rounded-full bg-[#E6F4F1] px-2.5 py-1 text-xs font-bold text-[#128C7E]">
              -{discountPct}% OFF
            </span>
          )}
          <SafeImage
            src={product.images[0]?.url}
            alt={product.title}
            className="h-full w-full object-contain p-4"
          />
        </div>

        <div className="flex flex-col justify-between">
          <div>
            {product.category && (
              <p className="text-xs font-semibold uppercase tracking-wider text-[#128C7E]">
                {product.category.name}
              </p>
            )}
            <h3 className="mt-1 text-lg font-bold text-[#222222]">
              {product.title}
            </h3>

            <div className="mt-2.5 flex items-baseline gap-2.5">
              <span className="text-2xl font-extrabold text-[#F05C4F]">
                {formatBdt(salePrice)}
              </span>
              {regPrice > salePrice && (
                <span className="text-sm text-slate-400 line-through">
                  {formatBdt(regPrice)}
                </span>
              )}
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs font-medium">
              {stock > 0 ? (
                <span className="text-[#128C7E]">
                  In Stock ({stock} available) • SKU: {variant?.sku}
                </span>
              ) : (
                <span className="text-red-600">Out of Stock</span>
              )}
              {unitWeightGrams > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                  <Scale className="h-3 w-3 text-[#128C7E]" />
                  {formatWeight(unitWeightGrams)}
                  {qty > 1 ? ` (Total: ${formatWeight(unitWeightGrams * qty)})` : ""}
                </span>
              )}
            </div>

            {product.shortDescription && (
              <p className="mt-2.5 text-xs leading-relaxed text-slate-600">
                {product.shortDescription}
              </p>
            )}

            {product.variants.length > 1 && (
              <div className="mt-4">
                <p className="mb-1.5 text-xs font-semibold text-slate-700">
                  Select Option:
                </p>
                <div className="flex flex-wrap gap-2">
                  {product.variants.map((v) => {
                    const active = v.id === variant?.id;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => {
                          setSelectedVariantId(v.id);
                          setQty(1);
                        }}
                        className={`flex items-center gap-1 rounded border px-2.5 py-1 text-xs font-medium transition-colors ${
                          active
                            ? "border-[#F05C4F] bg-[#F05C4F]/10 text-[#F05C4F]"
                            : "border-slate-200 text-slate-700 hover:border-slate-300"
                        }`}
                      >
                        {active && <Check className="h-3 w-3" />}
                        <span>
                          {v.title}
                          {(v.weightGrams ?? product.weightGrams ?? 0) > 0
                            ? ` (${formatWeight(Number(v.weightGrams ?? product.weightGrams ?? 0))})`
                            : ""}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="mt-5 space-y-2.5">
            <div className="flex items-center gap-3">
              <div className="flex h-10 items-center rounded border border-slate-300">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  className="px-2.5 text-slate-600 hover:text-black"
                  aria-label="Decrease quantity"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="w-8 text-center text-sm font-semibold">
                  {qty}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setQty((q) => Math.min(Math.max(1, stock), q + 1))
                  }
                  className="px-2.5 text-slate-600 hover:text-black"
                  aria-label="Increase quantity"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>

              <button
                type="button"
                disabled={stock <= 0 || busy}
                onClick={handleAdd}
                className="flex h-10 flex-1 items-center justify-center gap-2 rounded bg-[#F05C4F] px-4 text-sm font-bold text-white transition-colors hover:bg-[#df4d40] disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                <ShoppingCart className="h-4 w-4" />
                <span>{stock <= 0 ? "Out of Stock" : "Add to Cart"}</span>
              </button>
            </div>

            <Link
              href={`/product/${product.slug}`}
              onClick={onClose}
              className="block text-center text-xs font-semibold text-[#128C7E] hover:underline"
            >
              View Full Product Details →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
