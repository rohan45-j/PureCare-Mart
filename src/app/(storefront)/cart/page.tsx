"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Minus, Plus, ShoppingBag, Tag, Trash2 } from "lucide-react";
import { formatBdt } from "@/lib/utils/format";
import {
  formatWeight,
  resolveZoneForAddress,
} from "@/lib/shipping/weight-and-location";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { ProductCard } from "@/components/storefront/ProductCard";
import type { ProductCardData } from "@/components/storefront/QuickViewModal";
import { SafeImage } from "@/components/storefront/SafeImage";
import { useStorefront } from "@/components/storefront/StorefrontProviders";

interface ZonePreview {
  id: string;
  name: string;
  code: string;
  isDefault: boolean;
  methods: Array<{ id: string; name: string; fee: string | number }>;
}

export default function CartPage() {
  const { locale, t, tLabel } = useLocale();
  const {
    items,
    summary,
    cartLoading,
    deliveryLocation,
    updateCartItem,
    removeCartItem,
    notify,
  } = useStorefront();
  const [recommended, setRecommended] = useState<ProductCardData[]>([]);
  const [zones, setZones] = useState<ZonePreview[]>([]);
  const [selectedZoneId, setSelectedZoneId] = useState("");
  const [couponCode, setCouponCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [quote, setQuote] = useState<{
    couponDiscount: number;
    baseShippingFee?: number;
    weightSurcharge?: number;
    totalWeightGrams?: number;
    shippingFee: number;
    totalAmount: number;
  } | null>(null);

  useEffect(() => {
    fetch("/api/storefront/products?limit=5&sort=popular")
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json?.success && Array.isArray(json.data)) {
          setRecommended(json.data);
        }
      })
      .catch(() => {});

    fetch("/api/storefront/bootstrap")
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json?.success && Array.isArray(json.data?.shippingZones)) {
          const zList: ZonePreview[] = json.data.shippingZones;
          setZones(zList);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (zones.length === 0) return;
    const matched = resolveZoneForAddress(
      zones,
      deliveryLocation?.city,
      deliveryLocation?.region
    );
    if (matched) setSelectedZoneId(matched.id);
  }, [zones, deliveryLocation]);

  const selectedItems = useMemo(
    () => items.filter((i) => i.selected),
    [items]
  );

  useEffect(() => {
    if (!selectedZoneId || selectedItems.length === 0) {
      setQuote(null);
      return;
    }
    fetch("/api/checkout/quote", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        shippingZoneId: selectedZoneId,
        couponCode: appliedCoupon,
        items: selectedItems.map((i) => ({
          variantId: i.variantId,
          quantity: i.quantity,
        })),
      }),
    })
      .then((r) => r.json())
      .then((json) => {
        if (json?.success && json.data?.totals) {
          setQuoteError(null);
          setQuote(json.data.totals);
        } else {
          setQuoteError(json?.error?.message || null);
        }
      })
      .catch(() => {});
  }, [selectedZoneId, selectedItems, appliedCoupon]);

  async function applyPreviewCoupon(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedZoneId || selectedItems.length === 0 || !couponCode.trim()) return;
    const code = couponCode.trim().toUpperCase();
    const res = await fetch("/api/checkout/quote", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        shippingZoneId: selectedZoneId,
        couponCode: code,
        items: selectedItems.map((i) => ({
          variantId: i.variantId,
          quantity: i.quantity,
        })),
      }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      notify(json.error?.message || "Invalid coupon code", "error");
      setCouponCode("");
      setAppliedCoupon(null);
      return;
    }
    setAppliedCoupon(json.data.coupon?.code ?? code);
    setQuote(json.data.totals);
    notify(`Coupon ${json.data.coupon.code} applied!`);
  }

  return (
    <div className="mx-auto max-w-[1340px] px-3 py-6 md:px-4 md:py-8">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-[#222222]">{t("cart.myCart")}</h1>
        <span className="rounded-md bg-[#F05C4F] px-3 py-1 text-xs font-bold text-white">
          {summary.itemCount} {summary.itemCount === 1 ? t("common.item") : t("common.items")}
        </span>
      </div>

      {cartLoading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          {t("common.loading")}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
          <ShoppingBag className="mx-auto h-12 w-12 text-slate-300" />
          <h2 className="mt-3 text-lg font-bold text-[#222222]">
            {t("cart.emptyTitle")}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {t("cart.emptySubtitle")}
          </p>
          <Link
            href="/products"
            className="mt-5 inline-block rounded bg-[#F05C4F] px-6 py-2.5 text-sm font-bold text-white hover:bg-[#df4d40]"
          >
            {t("cart.browseProducts")}
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_370px]">
          {/* Cart Table */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="hidden grid-cols-[1fr_140px_110px_110px_40px] border-b border-slate-100 bg-slate-50 px-5 py-3 text-xs font-bold uppercase tracking-wider text-slate-500 md:grid">
              <span>{t("common.products")}</span>
              <span className="text-center">{t("cart.quantity")}</span>
              <span className="text-right">{t("cart.unitPrice")}</span>
              <span className="text-right">{t("cart.total")}</span>
              <span />
            </div>

            <div className="divide-y divide-slate-100">
              {items.map((item) => {
                const reg = Number(item.variant.regularPrice);
                const sale = Number(item.variant.salePrice);
                const maxStock =
                  item.variant.inventory?.quantityOnHand ?? item.quantity;

                return (
                  <div
                    key={item.id}
                    className="grid grid-cols-1 items-center gap-4 px-4 py-4 md:grid-cols-[1fr_140px_110px_110px_40px] md:px-5"
                  >
                    <div className="flex items-center gap-3.5">
                      <input
                        type="checkbox"
                        checked={item.selected}
                        onChange={(e) =>
                          void updateCartItem(item.id, {
                            selected: e.target.checked,
                          })
                        }
                        aria-label={`Select ${item.variant.product.title}`}
                        className="h-4 w-4 shrink-0 accent-[#F05C4F]"
                      />
                      <Link
                        href={`/product/${item.variant.product.slug}`}
                        className="h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-[#F05C4F]/30 bg-white p-1"
                      >
                        <SafeImage
                          src={item.variant.product.images[0]?.url}
                          alt={item.variant.product.title}
                          className="h-full w-full object-contain"
                        />
                      </Link>
                      <div className="min-w-0">
                        <Link
                          href={`/product/${item.variant.product.slug}`}
                          className="line-clamp-2 text-sm font-bold text-[#128C7E] hover:underline"
                        >
                          {item.variant.product.title}
                        </Link>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {item.variant.title} • {item.variant.product.category.name}
                          {(() => {
                            const unitWg =
                              item.variant.weightGrams ??
                              item.variant.product.weightGrams ??
                              0;
                            if (unitWg <= 0) return null;
                            return (
                              <span className="ml-1 font-semibold text-[#128C7E]">
                                •{" "}
                                {item.quantity > 1
                                  ? `${formatWeight(unitWg)} × ${item.quantity} (${formatWeight(unitWg * item.quantity)})`
                                  : formatWeight(unitWg)}
                              </span>
                            );
                          })()}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between md:justify-center">
                      <span className="text-xs font-semibold text-slate-500 md:hidden">
                        Quantity
                      </span>
                      <div className="inline-flex items-center overflow-hidden rounded-xl border border-slate-300 bg-white shadow-2xs">
                        <button
                          type="button"
                          onClick={() =>
                            void updateCartItem(item.id, {
                              quantity: Math.max(0, item.quantity - 1),
                            })
                          }
                          aria-label="Decrease quantity"
                          className="flex h-8 w-8 items-center justify-center border-r border-slate-300 bg-slate-100 text-slate-900 transition-colors hover:bg-[#FEF2F2] hover:text-[#F05C4F] active:bg-red-100"
                        >
                          <Minus className="h-4 w-4 stroke-[2.5]" />
                        </button>
                        <span className="min-w-[2.25rem] px-2 text-center text-sm font-extrabold tabular-nums text-slate-900">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            void updateCartItem(item.id, {
                              quantity: Math.min(maxStock, item.quantity + 1),
                            })
                          }
                          aria-label="Increase quantity"
                          className="flex h-8 w-8 items-center justify-center border-l border-slate-300 bg-slate-100 text-slate-900 transition-colors hover:bg-[#E6F4F1] hover:text-[#0F766E] active:bg-emerald-100"
                        >
                          <Plus className="h-4 w-4 stroke-[2.5]" />
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between md:block md:text-right">
                      <span className="text-xs font-semibold text-slate-500 md:hidden">
                        Unit Price
                      </span>
                      <div>
                        <p className="text-sm font-bold text-[#222222]">
                          {formatBdt(sale)}
                        </p>
                        {reg > sale && (
                          <p className="text-xs text-slate-400 line-through">
                            {formatBdt(reg)}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between md:block md:text-right">
                      <span className="text-xs font-semibold text-slate-500 md:hidden">
                        Total
                      </span>
                      <span className="text-sm font-bold text-[#F05C4F]">
                        {formatBdt(sale * item.quantity)}
                      </span>
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => void removeCartItem(item.id)}
                        aria-label="Remove item"
                        className="p-1.5 text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Order Summary Sidebar */}
          <aside className="h-fit rounded-xl border border-[#F05C4F] bg-white p-5">
            <h2 className="border-b border-slate-100 pb-3 text-lg font-bold text-[#222222]">
              {t("cart.orderSummary")}
            </h2>

            {zones.length > 0 && (
              <div className="mt-3">
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  {t("checkout.deliveryRegion")}
                </label>
                <select
                  value={selectedZoneId}
                  onChange={(e) => setSelectedZoneId(e.target.value)}
                  className="h-9 w-full rounded border border-slate-300 px-2.5 text-xs font-medium"
                >
                  {zones.map((z) => (
                    <option key={z.id} value={z.id}>
                      {tLabel(z.name)} ({formatBdt(z.methods[0]?.fee ?? 0)})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <form onSubmit={applyPreviewCoupon} className="mt-3 flex gap-2">
              <div className="flex h-9 flex-1 items-center rounded border border-slate-300 px-2.5">
                <Tag className="mr-1.5 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  placeholder={t("checkout.enterPromo")}
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value)}
                  className="w-full text-xs uppercase focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="h-9 rounded bg-[#128C7E] px-3 text-xs font-bold text-white"
              >
                {t("common.apply")}
              </button>
            </form>

            <div className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>{t("cart.subtotal")}</span>
                <span className="font-semibold text-[#222222]">
                  {formatBdt(summary.subtotal)}
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>{t("cart.productDiscount")}</span>
                <span className="font-semibold text-[#128C7E]">
                  - {formatBdt(summary.productDiscount)}
                </span>
              </div>
              {quote && quote.couponDiscount > 0 && (
                <div className="flex justify-between text-[#128C7E]">
                  <span>{locale === "bn" ? "কুপন ছাড়" : "Coupon Discount"}</span>
                  <span className="font-semibold">
                    - {formatBdt(quote.couponDiscount)}
                  </span>
                </div>
              )}
              {quote && (
                <>
                  {(quote.totalWeightGrams ?? 0) > 0 && (
                    <div className="flex justify-between text-slate-600">
                      <span>{t("cart.parcelWeight")}</span>
                      <span className="font-semibold text-[#222222]">
                        {formatWeight(quote.totalWeightGrams ?? 0)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between text-slate-600">
                    <span>{t("checkout.deliveryCharge")}</span>
                    <span className="font-semibold text-[#222222]">
                      {quote.shippingFee === 0
                        ? t("common.free")
                        : formatBdt(quote.shippingFee)}
                    </span>
                  </div>
                </>
              )}
              <div className="flex justify-between border-t border-slate-100 pt-3 text-base font-bold text-[#222222]">
                <span>{t("cart.estimatedTotal")}</span>
                <span className="text-[#F05C4F]">
                  {formatBdt(quote ? quote.totalAmount : summary.total)}
                </span>
              </div>
              {quoteError && (
                <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                  {quoteError}
                </p>
              )}
            </div>

            <Link
              href={summary.selectedCount > 0 ? "/checkout" : "#"}
              aria-disabled={summary.selectedCount === 0}
              className={`mt-5 block w-full rounded-[4px] py-3 text-center text-sm font-bold text-white transition-colors ${
                summary.selectedCount > 0
                  ? "bg-[#F05C4F] hover:bg-[#df4d40]"
                  : "pointer-events-none bg-slate-300"
              }`}
            >
              {t("cart.proceedCheckout")}
            </Link>
          </aside>
        </div>
      )}

      {/* You May Like Cross-Sell */}
      {recommended.length > 0 && (
        <section className="mt-12">
          <h2 className="mb-4 text-xl font-bold text-[#222222]">
            {t("cart.recommended")}
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
            {recommended.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
