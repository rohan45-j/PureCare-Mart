"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Heart,
  Minus,
  Plus,
  Scale,
  ShoppingBag,
  ShoppingCart,
  Star,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { formatWeight } from "@/lib/shipping/weight-and-location";
import { calcDiscountPercent, formatBdt } from "@/lib/utils/format";
import { SafeImage } from "./SafeImage";
import { useStorefront } from "./StorefrontProviders";

export interface PdpVariantDto {
  id: string;
  sku: string;
  title: string;
  size: string | null;
  colorName: string | null;
  colorHex: string | null;
  colorSwatchUrl: string | null;
  regularPrice: number;
  salePrice: number;
  weightGrams?: number | null;
  isDefault: boolean;
  stockQty: number;
}

export interface PdpProductDto {
  id: string;
  title: string;
  slug: string;
  shortDescription: string | null;
  descriptionHtml: string | null;
  weightGrams?: number;
  ratingAvg: number;
  reviewCount: number;
  category: {
    id: string;
    name: string;
    slug: string;
    parent: { name: string; slug: string } | null;
  };
  brand: { id: string; name: string; slug: string } | null;
  images: Array<{ id: string; url: string; altText: string | null }>;
  variants: PdpVariantDto[];
  reviews: Array<{
    id: string;
    authorName: string;
    rating: number;
    title: string | null;
    comment: string;
    isVerifiedPurchase: boolean;
    adminReply: string | null;
    createdAt: string;
  }>;
}

export interface PdpRelatedDto {
  id: string;
  title: string;
  slug: string;
  baseSalePrice: number;
  weightGrams?: number;
  ratingAvg: number;
  imageUrl: string | null;
}

export function PdpClient({
  product,
  relatedProducts,
}: {
  product: PdpProductDto;
  relatedProducts: PdpRelatedDto[];
}) {
  const router = useRouter();
  const { addToCart, toggleWishlist, wishlistIds, notify, customer } =
    useStorefront();

  const [selectedVariantId, setSelectedVariantId] = useState<string>(
    product.variants[0]?.id ?? ""
  );
  const [imageIndex, setImageIndex] = useState(0);
  const [zoomActive, setZoomActive] = useState(false);
  const [zoomOrigin, setZoomOrigin] = useState({ x: 50, y: 50 });
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxZoomed, setLightboxZoomed] = useState(false);
  const [qty, setQty] = useState(1);
  const [activeTab, setActiveTab] = useState<"description" | "specs" | "reviews">(
    "description"
  );
  const [expandedDesc, setExpandedDesc] = useState(false);
  const [busy, setBusy] = useState(false);

  // Review form state
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState("");
  const [reviewComment, setReviewComment] = useState("");
  const [reviewAuthor, setReviewAuthor] = useState(customer?.name ?? "");
  const [reviewSubmitting, setReviewSubmitting] = useState(false);

  useEffect(() => {
    if (!lightboxOpen) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setLightboxOpen(false);
        setLightboxZoomed(false);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightboxOpen]);

  const variant =
    product.variants.find((v) => v.id === selectedVariantId) ??
    product.variants[0];

  const stock = variant?.stockQty ?? 0;
  const regPrice = variant?.regularPrice ?? 0;
  const salePrice = variant?.salePrice ?? 0;
  const unitWeightGrams = Math.max(
    0,
    Number(variant?.weightGrams ?? product.weightGrams ?? 0)
  );
  const savings = Math.max(0, regPrice - salePrice);
  const discountPct = calcDiscountPercent(regPrice, salePrice);
  const wishlisted = wishlistIds.has(product.id);

  const uniqueSizes = Array.from(
    new Set(product.variants.map((v) => v.size).filter(Boolean))
  ) as string[];
  const uniqueColors = Array.from(
    new Set(product.variants.map((v) => v.colorName).filter(Boolean))
  ) as string[];

  function selectByAttribute(size?: string | null, colorName?: string | null) {
    const match =
      product.variants.find(
        (v) =>
          (size === undefined || v.size === size) &&
          (colorName === undefined || v.colorName === colorName)
      ) ??
      product.variants.find(
        (v) =>
          (size && v.size === size) || (colorName && v.colorName === colorName)
      );
    if (match) {
      setSelectedVariantId(match.id);
      setQty(1);
    }
  }

  async function handleAddToCart() {
    if (!variant || stock <= 0) return;
    setBusy(true);
    await addToCart(variant.id, qty);
    setBusy(false);
  }

  async function handleBuyNow() {
    if (!variant || stock <= 0) return;
    setBusy(true);
    const ok = await addToCart(variant.id, qty, { openDrawer: false });
    setBusy(false);
    if (ok) router.push("/checkout");
  }

  async function handleReviewSubmit(e: React.FormEvent) {
    e.preventDefault();
    setReviewSubmitting(true);
    try {
      const res = await fetch(
        `/api/storefront/products/${product.slug}/reviews`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            authorName: reviewAuthor || undefined,
            rating: reviewRating,
            title: reviewTitle || undefined,
            comment: reviewComment,
          }),
        }
      );
      const json = await res.json();
      if (!res.ok || !json.success) {
        notify(json.error?.message || "Failed to submit review", "error");
        return;
      }
      setReviewTitle("");
      setReviewComment("");
      notify("Thank you! Your review has been submitted for approval.");
    } finally {
      setReviewSubmitting(false);
    }
  }

  const gallery =
    product.images.length > 0
      ? product.images
      : [{ id: "fallback", url: "/images/product-placeholder.svg", altText: product.title }];

  return (
    <div className="mx-auto max-w-[1340px] px-3 py-5 md:px-4 md:py-7">
      {/* Breadcrumb */}
      <nav className="mb-4 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
        <Link href="/" className="hover:text-[#F05C4F]">
          Home
        </Link>
        <ChevronRight className="h-3.5 w-3.5" />
        {product.category.parent && (
          <>
            <Link
              href={`/categories/${product.category.parent.slug}`}
              className="hover:text-[#F05C4F]"
            >
              {product.category.parent.name}
            </Link>
            <ChevronRight className="h-3.5 w-3.5" />
          </>
        )}
        <Link
          href={`/categories/${product.category.slug}`}
          className="hover:text-[#F05C4F]"
        >
          {product.category.name}
        </Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <span className="truncate font-semibold text-[#222222]">
          {product.title}
        </span>
      </nav>

      {/* 3-Column Desktop PDP */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[440px_1fr_290px]">
        {/* Left: Image Gallery with Hover Magnifier & Click Lightbox Zoom */}
        <div>
          <div
            onMouseEnter={() => setZoomActive(true)}
            onMouseLeave={() => setZoomActive(false)}
            onMouseMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const x = Math.max(
                0,
                Math.min(100, ((e.clientX - rect.left) / rect.width) * 100)
              );
              const y = Math.max(
                0,
                Math.min(100, ((e.clientY - rect.top) / rect.height) * 100)
              );
              setZoomOrigin({ x, y });
            }}
            onClick={() => {
              setLightboxZoomed(false);
              setLightboxOpen(true);
            }}
            role="button"
            tabIndex={0}
            aria-label="Zoom product image"
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setLightboxZoomed(false);
                setLightboxOpen(true);
              }
            }}
            className="group relative aspect-square cursor-zoom-in overflow-hidden rounded-xl border border-[#EBEBEB] bg-white"
          >
            {discountPct > 0 && (
              <span className="absolute left-3.5 top-3.5 z-10 rounded-md bg-[#D1FAE5] px-2.5 py-1 text-xs font-bold text-[#128C7E]">
                -{discountPct}% OFF
              </span>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                void toggleWishlist(product.id);
              }}
              aria-label="Toggle wishlist"
              className="absolute right-3.5 top-3.5 z-10 flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-[#128C7E] shadow-sm hover:bg-[#128C7E] hover:text-white"
            >
              <Heart
                className={`h-5 w-5 ${wishlisted ? "fill-[#F05C4F] text-[#F05C4F]" : ""}`}
              />
            </button>

            <div
              style={
                zoomActive
                  ? {
                      transform: "scale(2.15)",
                      transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%`,
                    }
                  : undefined
              }
              className="h-full w-full transition-transform duration-150 ease-out"
            >
              <SafeImage
                src={gallery[imageIndex]?.url}
                alt={gallery[imageIndex]?.altText || product.title}
                className="h-full w-full object-contain p-5"
              />
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setLightboxZoomed(false);
                setLightboxOpen(true);
              }}
              aria-label="Open full-screen image zoom"
              className="absolute bottom-3 right-3 z-10 flex items-center gap-1 rounded-full border border-slate-200 bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-slate-700 shadow-xs transition-colors hover:border-[#F05C4F] hover:text-[#F05C4F]"
            >
              <ZoomIn className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Hover or Click to Zoom</span>
              <span className="sm:hidden">Tap to Zoom</span>
            </button>
          </div>

          {gallery.length > 1 && (
            <div className="mt-3 flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setImageIndex(
                    (i) => (i - 1 + gallery.length) % gallery.length
                  )
                }
                aria-label="Previous image"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 hover:border-[#F05C4F]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <div className="flex flex-1 gap-2 overflow-x-auto py-1">
                {gallery.map((img, idx) => (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => setImageIndex(idx)}
                    className={`h-16 w-16 shrink-0 overflow-hidden rounded-lg border-2 bg-white p-1 ${
                      idx === imageIndex
                        ? "border-[#128C7E]"
                        : "border-slate-200"
                    }`}
                  >
                    <SafeImage
                      src={img.url}
                      alt={img.altText || product.title}
                      className="h-full w-full object-contain"
                    />
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() =>
                  setImageIndex((i) => (i + 1) % gallery.length)
                }
                aria-label="Next image"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 hover:border-[#F05C4F]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>

        {/* Center: Purchase Panel */}
        <div className="rounded-xl bg-white p-1 md:p-2">
          <h1 className="text-[22px] font-bold leading-snug text-[#333333] md:text-[26px]">
            {product.title}
          </h1>

          {/* Rating + Stock */}
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((star) => (
                <Star
                  key={star}
                  className={`h-4 w-4 ${
                    star <= Math.round(product.ratingAvg)
                      ? "fill-amber-400 text-amber-400"
                      : "text-amber-400"
                  }`}
                />
              ))}
              <span className="ml-1 text-xs text-slate-500">
                ({product.reviewCount} reviews)
              </span>
            </div>

            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                stock > 0
                  ? "bg-[#E6F4F1] text-[#128C7E]"
                  : "bg-red-50 text-red-600"
              }`}
            >
              {stock > 0 ? `In Stock (${stock} left)` : "Out of Stock"}
            </span>

            {unitWeightGrams > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-bold text-slate-700">
                <Scale className="h-3.5 w-3.5 text-[#128C7E]" />
                <span>Weight: {formatWeight(unitWeightGrams)}</span>
              </span>
            )}
          </div>

          {/* Price Block */}
          <div className="mt-4 flex flex-wrap items-baseline gap-3">
            <span className="text-3xl font-extrabold text-[#F05C4F]">
              {formatBdt(salePrice)}
            </span>
            {savings > 0 && (
              <div className="flex flex-col">
                <span className="text-xs font-semibold text-amber-600">
                  {formatBdt(savings)} Off
                </span>
                <span className="text-sm font-medium text-slate-400 line-through">
                  {formatBdt(regPrice)}
                </span>
              </div>
            )}
          </div>

          {product.shortDescription && (
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              {product.shortDescription}
            </p>
          )}

          {/* Variant Selectors */}
          {uniqueSizes.length > 0 && (
            <div className="mt-5">
              <p className="mb-2 text-sm font-semibold text-[#333333]">
                Select Size:
              </p>
              <div className="flex flex-wrap gap-2">
                {uniqueSizes.map((sz) => {
                  const active = variant?.size === sz;
                  return (
                    <button
                      key={sz}
                      type="button"
                      onClick={() =>
                        selectByAttribute(sz, variant?.colorName ?? undefined)
                      }
                      className={`relative flex items-center gap-1 rounded border px-3.5 py-1.5 text-xs font-bold transition-colors ${
                        active
                          ? "border-[#F05C4F] bg-[#F05C4F]/10 text-[#F05C4F]"
                          : "border-slate-300 text-slate-700 hover:border-[#F05C4F]"
                      }`}
                    >
                      <span>{sz}</span>
                      {active && <Check className="h-3.5 w-3.5" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {uniqueColors.length > 0 && (
            <div className="mt-4">
              <p className="mb-2 text-sm font-semibold text-[#333333]">
                Color: <span className="text-[#128C7E]">{variant?.colorName}</span>
              </p>
              <div className="flex flex-wrap gap-2">
                {uniqueColors.map((col) => {
                  const active = variant?.colorName === col;
                  const sample = product.variants.find(
                    (v) => v.colorName === col
                  );
                  return (
                    <button
                      key={col}
                      type="button"
                      onClick={() =>
                        selectByAttribute(variant?.size ?? undefined, col)
                      }
                      className={`flex items-center gap-2 rounded border px-2.5 py-1.5 text-xs font-semibold ${
                        active
                          ? "border-[#F05C4F] bg-[#F05C4F]/10 text-[#F05C4F]"
                          : "border-slate-300 text-slate-700"
                      }`}
                    >
                      {sample?.colorSwatchUrl ? (
                        <img
                          src={sample.colorSwatchUrl}
                          alt={col}
                          className="h-5 w-5 rounded object-cover"
                        />
                      ) : sample?.colorHex ? (
                        <span
                          className="h-4 w-4 rounded-full border border-slate-300"
                          style={{ backgroundColor: sample.colorHex }}
                        />
                      ) : null}
                      <span>{col}</span>
                      {active && <Check className="h-3.5 w-3.5" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {product.variants.length > 1 &&
            ((uniqueSizes.length === 0 && uniqueColors.length === 0) ||
              product.variants.some((v) => !v.size && !v.colorName) ||
              (uniqueColors.length > 0 && product.variants.some((v) => !v.colorName)) ||
              (uniqueSizes.length > 0 && product.variants.some((v) => !v.size))) && (
              <div className="mt-5">
                <p className="mb-2 text-sm font-semibold text-[#333333]">
                  Select Pack / Option:
                </p>
                <div className="flex flex-wrap gap-2">
                  {product.variants.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => {
                        setSelectedVariantId(v.id);
                        setQty(1);
                      }}
                      className={`rounded border px-3 py-1.5 text-xs font-semibold ${
                        v.id === variant?.id
                          ? "border-[#F05C4F] bg-[#F05C4F]/10 text-[#F05C4F]"
                          : "border-slate-300 text-slate-700"
                      }`}
                    >
                      {v.title}
                      {(v.weightGrams ?? product.weightGrams ?? 0) > 0
                        ? ` • ${formatWeight(Number(v.weightGrams ?? product.weightGrams ?? 0))}`
                        : ""}
                    </button>
                  ))}
                </div>
              </div>
            )}

          {/* Quantity + Add to Cart + Order Now */}
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <div className="flex h-[50px] items-center rounded-[5px] border border-[#F05C4F]/60 px-2">
              <button
                type="button"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
                className="p-2 text-[#F05C4F] hover:opacity-75"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="w-10 text-center text-sm font-bold text-[#222222]">
                {qty}
              </span>
              <button
                type="button"
                onClick={() =>
                  setQty((q) => Math.min(Math.max(1, stock), q + 1))
                }
                aria-label="Increase quantity"
                className="p-2 text-[#F05C4F] hover:opacity-75"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              disabled={stock <= 0 || busy}
              onClick={handleAddToCart}
              className="flex h-[50px] min-w-[155px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-[5px] bg-[var(--shop-primary,#F05C4F)] px-5 text-base font-bold text-white transition-all duration-200 hover:bg-[var(--shop-primary-hover,#df4d40)] hover:shadow-sm disabled:cursor-not-allowed disabled:opacity-60 active:scale-[0.98]"
            >
              <ShoppingCart className="h-4 w-4" />
              <span>{stock <= 0 ? "Out of Stock" : "Add to Cart"}</span>
            </button>

            <button
              type="button"
              disabled={stock <= 0 || busy}
              onClick={handleBuyNow}
              className="flex h-[50px] min-w-[155px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-[5px] bg-[var(--shop-secondary,#128C7E)] px-5 text-[15px] font-bold text-white transition-all duration-200 hover:bg-[var(--shop-secondary-hover,#0e7367)] hover:shadow-sm disabled:cursor-not-allowed disabled:opacity-60 active:scale-[0.98]"
            >
              <ShoppingBag className="h-4 w-4" />
              <span>Order Now</span>
            </button>
          </div>

          {/* Metadata */}
          <div className="mt-6 space-y-1.5 border-t border-slate-100 pt-4 text-xs text-slate-600">
            <p>
              <span className="font-semibold text-slate-800">SKU:</span>{" "}
              {variant?.sku || "N/A"}
            </p>
            {unitWeightGrams > 0 && (
              <p>
                <span className="font-semibold text-slate-800">Product Weight:</span>{" "}
                {formatWeight(unitWeightGrams)}
                {qty > 1
                  ? ` (Selected ${qty}x: ${formatWeight(unitWeightGrams * qty)})`
                  : ""}
              </p>
            )}
            <p>
              <span className="font-semibold text-slate-800">Category:</span>{" "}
              <Link
                href={`/categories/${product.category.slug}`}
                className="text-[#F05C4F] hover:underline"
              >
                {product.category.name}
              </Link>
            </p>
            {product.brand && (
              <p>
                <span className="font-semibold text-slate-800">Brand:</span>{" "}
                <Link
                  href={`/brands/${product.brand.slug}`}
                  className="text-[#F05C4F] hover:underline"
                >
                  {product.brand.name}
                </Link>
              </p>
            )}
          </div>
        </div>

        {/* Right: Related Products Sidebar */}
        <aside className="rounded-xl border border-[#EBEBEB] bg-white p-4">
          <h2 className="mb-3 border-b border-slate-100 pb-2 text-lg font-bold text-[#222222]">
            Related Products
          </h2>
          {relatedProducts.length === 0 ? (
            <p className="text-xs text-slate-500">No related products yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {relatedProducts.map((rel) => (
                <Link
                  key={rel.id}
                  href={`/product/${rel.slug}`}
                  className="group flex items-center gap-3 rounded-xl px-2 py-2.5 transition-all duration-200 hover:bg-slate-50"
                >
                  <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-slate-100 bg-white">
                    <SafeImage
                      src={rel.imageUrl}
                      alt={rel.title}
                      className="h-full w-full object-contain p-1 transition-transform duration-300 group-hover:scale-105"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="line-clamp-2 text-xs font-semibold text-[#222222] transition-colors group-hover:text-[#F05C4F]">
                      {rel.title}
                    </p>
                    <p className="mt-0.5 text-sm font-bold text-[#F05C4F]">
                      {formatBdt(rel.baseSalePrice)}
                    </p>
                    {(rel.weightGrams ?? 0) > 0 && (
                      <p className="mt-0.5 text-[11px] font-medium text-slate-500">
                        Weight: {formatWeight(rel.weightGrams ?? 0)}
                      </p>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </aside>
      </div>

      {/* Below Fold: Pill Tabs (Description | Specifications | Reviews) */}
      <div className="mt-8 rounded-xl border border-[#EBEBEB] bg-white p-5">
        <div className="flex flex-wrap gap-2.5 border-b border-slate-100 pb-4">
          {[
            { id: "description", label: "Description" },
            { id: "specs", label: "Specifications" },
            { id: "reviews", label: `Reviews (${product.reviews.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() =>
                setActiveTab(tab.id as "description" | "specs" | "reviews")
              }
              className={`rounded-full border px-5 py-2 text-sm font-semibold transition-colors ${
                activeTab === tab.id
                  ? "border-[#F05C4F] bg-[#F05C4F]/5 text-[#F05C4F]"
                  : "border-slate-200 text-slate-600 hover:border-slate-300"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="pt-5">
          {activeTab === "description" && (
            <div>
              {product.descriptionHtml ? (
                <div
                  className={`prose max-w-none text-sm leading-relaxed text-slate-700 ${
                    expandedDesc ? "" : "max-h-56 overflow-hidden"
                  }`}
                  dangerouslySetInnerHTML={{ __html: product.descriptionHtml }}
                />
              ) : (
                <p className="text-sm text-slate-600">
                  {product.shortDescription || "No additional description provided."}
                </p>
              )}
              {product.descriptionHtml &&
                product.descriptionHtml.length > 260 && (
                  <button
                    type="button"
                    onClick={() => setExpandedDesc((e) => !e)}
                    className="mt-3 text-xs font-bold text-[#128C7E] hover:underline"
                  >
                    {expandedDesc ? "Show Less" : "See More"}
                  </button>
                )}
            </div>
          )}

          {activeTab === "specs" && (
            <div className="overflow-x-auto">
              <table className="w-full max-w-xl text-left text-sm">
                <tbody className="divide-y divide-slate-100">
                  <tr>
                    <th className="py-2.5 pr-4 font-semibold text-slate-600">
                      SKU
                    </th>
                    <td className="py-2.5 text-[#222222]">
                      {variant?.sku ?? "N/A"}
                    </td>
                  </tr>
                  <tr>
                    <th className="py-2.5 pr-4 font-semibold text-slate-600">
                      Category
                    </th>
                    <td className="py-2.5 text-[#222222]">
                      {product.category.name}
                    </td>
                  </tr>
                  {product.brand && (
                    <tr>
                      <th className="py-2.5 pr-4 font-semibold text-slate-600">
                        Brand
                      </th>
                      <td className="py-2.5 text-[#222222]">
                        {product.brand.name}
                      </td>
                    </tr>
                  )}
                  <tr>
                    <th className="py-2.5 pr-4 font-semibold text-slate-600">
                      Selected Variant
                    </th>
                    <td className="py-2.5 text-[#222222]">
                      {variant?.title ?? "Standard"}
                    </td>
                  </tr>
                  {unitWeightGrams > 0 && (
                    <tr>
                      <th className="py-2.5 pr-4 font-semibold text-slate-600">
                        Weight
                      </th>
                      <td className="py-2.5 font-semibold text-[#222222]">
                        {formatWeight(unitWeightGrams)}
                      </td>
                    </tr>
                  )}
                  <tr>
                    <th className="py-2.5 pr-4 font-semibold text-slate-600">
                      Availability
                    </th>
                    <td className="py-2.5 text-[#222222]">
                      {stock > 0 ? `In Stock (${stock} units)` : "Out of Stock"}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}

          {activeTab === "reviews" && (
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
              <div className="space-y-4">
                <h3 className="text-base font-bold text-[#222222]">
                  Customer Reviews
                </h3>
                {product.reviews.length === 0 ? (
                  <p className="text-sm text-slate-500">
                    No approved reviews yet. Be the first to review this product!
                  </p>
                ) : (
                  product.reviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="rounded-lg border border-slate-100 bg-slate-50 p-4"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-bold text-[#222222]">
                          {rev.authorName}
                        </span>
                        {rev.isVerifiedPurchase && (
                          <span className="rounded bg-[#E6F4F1] px-2 py-0.5 text-[10px] font-bold text-[#128C7E]">
                            Verified Buyer
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex items-center gap-0.5">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            className={`h-3.5 w-3.5 ${
                              s <= rev.rating
                                ? "fill-amber-400 text-amber-400"
                                : "text-slate-300"
                            }`}
                          />
                        ))}
                      </div>
                      {rev.title && (
                        <p className="mt-2 text-sm font-semibold text-[#222222]">
                          {rev.title}
                        </p>
                      )}
                      <p className="mt-1 text-sm text-slate-600">
                        {rev.comment}
                      </p>
                      {rev.adminReply && (
                        <div className="mt-2.5 rounded border-l-2 border-[#128C7E] bg-white p-2.5 text-xs text-slate-700">
                          <span className="font-bold text-[#128C7E]">
                            Store Reply:
                          </span>{" "}
                          {rev.adminReply}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>

              <form
                onSubmit={handleReviewSubmit}
                className="space-y-3 rounded-xl border border-slate-200 p-4"
              >
                <h3 className="text-base font-bold text-[#222222]">
                  Write a Review
                </h3>
                {!customer && (
                  <input
                    type="text"
                    required
                    placeholder="Your Name"
                    value={reviewAuthor}
                    onChange={(e) => setReviewAuthor(e.target.value)}
                    className="h-10 w-full rounded border border-slate-300 px-3 text-sm focus:border-[#F05C4F] focus:outline-none"
                  />
                )}
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Rating
                  </label>
                  <div className="flex gap-1">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setReviewRating(s)}
                        aria-label={`Rate ${s} stars`}
                      >
                        <Star
                          className={`h-5 w-5 ${
                            s <= reviewRating
                              ? "fill-amber-400 text-amber-400"
                              : "text-slate-300"
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  type="text"
                  placeholder="Review headline (optional)"
                  value={reviewTitle}
                  onChange={(e) => setReviewTitle(e.target.value)}
                  className="h-10 w-full rounded border border-slate-300 px-3 text-sm focus:border-[#F05C4F] focus:outline-none"
                />
                <textarea
                  required
                  rows={3}
                  placeholder="Share your experience with this product..."
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  className="w-full rounded border border-slate-300 p-3 text-sm focus:border-[#F05C4F] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={reviewSubmitting}
                  className="rounded bg-[#128C7E] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#0e7367] disabled:opacity-60"
                >
                  {reviewSubmitting ? "Submitting..." : "Submit Review"}
                </button>
              </form>
            </div>
          )}
        </div>
      </div>

      {/* Fullscreen Image Zoom Lightbox Modal */}
      {lightboxOpen && (
        <div
          onClick={() => {
            setLightboxOpen(false);
            setLightboxZoomed(false);
          }}
          className="fixed inset-0 z-[150] flex items-center justify-center bg-black/85 p-3 sm:p-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
              <p className="truncate pr-3 text-sm font-bold text-slate-900">
                {product.title}
              </p>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => setLightboxZoomed((z) => !z)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:border-[#F05C4F] hover:text-[#F05C4F]"
                >
                  {lightboxZoomed ? (
                    <>
                      <ZoomOut className="h-3.5 w-3.5" />
                      <span>1x Fit</span>
                    </>
                  ) : (
                    <>
                      <ZoomIn className="h-3.5 w-3.5" />
                      <span>2x Zoom</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLightboxOpen(false);
                    setLightboxZoomed(false);
                  }}
                  aria-label="Close zoom modal"
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="relative flex-1 overflow-auto bg-white p-4 sm:p-6">
              <div
                onClick={() => setLightboxZoomed((z) => !z)}
                className={`mx-auto flex items-center justify-center transition-all duration-200 ${
                  lightboxZoomed
                    ? "min-h-[540px] w-[180%] cursor-zoom-out sm:w-[160%]"
                    : "h-[58vh] w-full cursor-zoom-in"
                }`}
              >
                <img
                  src={gallery[imageIndex]?.url}
                  alt={gallery[imageIndex]?.altText || product.title}
                  className="max-h-full max-w-full object-contain"
                />
              </div>

              {gallery.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setImageIndex(
                        (i) => (i - 1 + gallery.length) % gallery.length
                      )
                    }
                    aria-label="Previous zoomed image"
                    className="absolute left-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white/95 text-slate-800 shadow-md hover:border-[#F05C4F]"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setImageIndex((i) => (i + 1) % gallery.length)
                    }
                    aria-label="Next zoomed image"
                    className="absolute right-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white/95 text-slate-800 shadow-md hover:border-[#F05C4F]"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
