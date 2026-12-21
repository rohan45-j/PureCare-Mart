"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowRight,
  MapPin,
  Minus,
  Plus,
  ShoppingBag,
  ShoppingCart,
  Trash2,
  X,
} from "lucide-react";
import {
  formatWeight,
  resolveZoneForAddress,
} from "@/lib/shipping/weight-and-location";
import { formatBdt } from "@/lib/utils/format";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { SafeImage } from "./SafeImage";
import { useStorefront } from "./StorefrontProviders";

interface ZoneDto {
  id: string;
  name: string;
  code: string;
  isDefault: boolean;
}

export function CartDrawer() {
  const pathname = usePathname();
  const router = useRouter();
  const { t, tLabel } = useLocale();
  const {
    items,
    summary,
    cartLoading,
    cartDrawerOpen,
    setCartDrawerOpen,
    deliveryLocation,
    setLocationModalOpen,
    updateCartItem,
    removeCartItem,
  } = useStorefront();

  const [zones, setZones] = useState<ZoneDto[]>([]);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [quote, setQuote] = useState<{
    shippingFee: number;
    baseShippingFee?: number;
    weightSurcharge?: number;
    totalWeightGrams?: number;
    totalAmount: number;
  } | null>(null);

  // Close drawer on route navigation
  useEffect(() => {
    setCartDrawerOpen(false);
  }, [pathname, setCartDrawerOpen]);

  // Close drawer on Escape key
  useEffect(() => {
    if (!cartDrawerOpen) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setCartDrawerOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [cartDrawerOpen, setCartDrawerOpen]);

  useEffect(() => {
    if (!cartDrawerOpen || zones.length > 0) return;
    fetch("/api/storefront/bootstrap", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json?.success && Array.isArray(json.data?.shippingZones)) {
          setZones(json.data.shippingZones);
        }
      })
      .catch(() => {});
  }, [cartDrawerOpen, zones.length]);

  const selectedItems = useMemo(() => items.filter((i) => i.selected), [items]);
  const matchedZone = useMemo(
    () =>
      resolveZoneForAddress(
        zones,
        deliveryLocation?.city,
        deliveryLocation?.region
      ),
    [zones, deliveryLocation]
  );

  useEffect(() => {
    if (!cartDrawerOpen || !matchedZone || selectedItems.length === 0) {
      setQuote(null);
      setQuoteError(null);
      return;
    }
    fetch("/api/checkout/quote", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        shippingZoneId: matchedZone.id,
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
  }, [cartDrawerOpen, matchedZone, selectedItems]);

  if (!cartDrawerOpen) return null;

  const locationText = deliveryLocation
    ? deliveryLocation.label
      ? `${tLabel(deliveryLocation.label)} • ${deliveryLocation.area || tLabel(deliveryLocation.city)}`
      : deliveryLocation.area
        ? `${deliveryLocation.area}, ${tLabel(deliveryLocation.city)}`
        : tLabel(deliveryLocation.city)
    : t("header.selectLocation");

  return (
    <div
      className="fixed inset-0 z-[1020] flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Cart"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs transition-opacity"
        onClick={() => setCartDrawerOpen(false)}
      />

      {/* Slide-over Panel */}
      <aside className="relative z-10 flex h-full w-full max-w-[430px] flex-col bg-white shadow-2xl">
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5 sm:px-5">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#F05C4F]/10 text-[#F05C4F]">
              <ShoppingCart className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                {t("cart.myCart")}
              </h2>
              <p className="text-[11px] font-medium text-slate-500">
                {summary.itemCount} {summary.itemCount === 1 ? t("common.item") : t("common.items")}{" "}
                ({summary.selectedCount} {t("cart.selected")})
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setCartDrawerOpen(false)}
            aria-label="Close cart drawer"
            className="rounded-full p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Location Bar */}
        <button
          type="button"
          onClick={() => setLocationModalOpen(true)}
          className="flex items-center justify-between border-b border-slate-100 bg-slate-50/80 px-4 py-2 text-left text-xs transition-colors hover:bg-slate-100 sm:px-5"
        >
          <span className="flex min-w-0 items-center gap-1.5 text-slate-600">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#128C7E]" />
            <span className="truncate font-semibold text-slate-800">
              {locationText}
            </span>
          </span>
          <span className="shrink-0 font-bold text-[#128C7E]">{t("header.change")}</span>
        </button>

        {/* Scrollable Cart Items */}
        <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-5">
          {cartLoading ? (
            <div className="py-12 text-center text-sm text-slate-500">
              {t("common.loading")}
            </div>
          ) : items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-12 text-center">
              <div className="mb-3 grid h-16 w-16 place-items-center rounded-full bg-slate-100">
                <ShoppingBag className="h-8 w-8 text-slate-400" />
              </div>
              <h3 className="text-base font-bold text-slate-900">
                {t("cart.emptyTitle")}
              </h3>
              <p className="mt-1 max-w-[240px] text-xs text-slate-500">
                {t("cart.emptySubtitle")}
              </p>
              <Link
                href="/products"
                onClick={() => setCartDrawerOpen(false)}
                className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-[#F05C4F] px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#df4d40]"
              >
                {t("cart.browseProducts")}
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {items.map((item) => {
                const reg = Number(item.variant.regularPrice);
                const sale = Number(item.variant.salePrice);
                const maxStock =
                  item.variant.inventory?.quantityOnHand ?? item.quantity;
                const unitWg =
                  item.variant.weightGrams ??
                  item.variant.product.weightGrams ??
                  0;

                return (
                  <div
                    key={item.id}
                    className={`flex items-start gap-3 rounded-2xl border p-3 transition-colors ${
                      item.selected
                        ? "border-slate-200 bg-white"
                        : "border-slate-100 bg-slate-50/70 opacity-75"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={item.selected}
                      onChange={(e) =>
                        void updateCartItem(item.id, {
                          selected: e.target.checked,
                        })
                      }
                      aria-label={`Select ${item.variant.product.title}`}
                      className="mt-2 h-4 w-4 shrink-0 accent-[#F05C4F]"
                    />

                    <Link
                      href={`/product/${item.variant.product.slug}`}
                      onClick={() => setCartDrawerOpen(false)}
                      className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-white p-1"
                    >
                      <SafeImage
                        src={item.variant.product.images[0]?.url}
                        alt={item.variant.product.title}
                        className="h-full w-full object-contain"
                      />
                    </Link>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          href={`/product/${item.variant.product.slug}`}
                          onClick={() => setCartDrawerOpen(false)}
                          className="line-clamp-2 text-xs font-bold text-slate-900 hover:text-[#128C7E]"
                        >
                          {item.variant.product.title}
                        </Link>
                        <button
                          type="button"
                          onClick={() => void removeCartItem(item.id)}
                          aria-label="Remove item"
                          className="shrink-0 rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {item.variant.title}
                        {unitWg > 0
                          ? ` • ${formatWeight(unitWg * item.quantity)}`
                          : ""}
                      </p>

                      <div className="mt-2.5 flex items-center justify-between gap-2">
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

                        <div className="text-right">
                          <p className="text-sm font-extrabold text-[#F05C4F]">
                            {formatBdt(sale * item.quantity)}
                          </p>
                          {reg > sale && (
                            <p className="text-[10px] text-slate-400 line-through">
                              {formatBdt(reg * item.quantity)}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Drawer Footer */}
        {items.length > 0 && (
          <div className="border-t border-slate-200 bg-slate-50/90 px-4 py-4 sm:px-5">
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>{t("cart.subtotal")}</span>
                <span className="font-semibold text-slate-900">
                  {formatBdt(summary.subtotal)}
                </span>
              </div>
              {summary.productDiscount > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>{t("cart.discount")}</span>
                  <span className="font-semibold text-[#128C7E]">
                    − {formatBdt(summary.productDiscount)}
                  </span>
                </div>
              )}
              {quote && (quote.totalWeightGrams ?? 0) > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>{t("cart.parcelWeight")}</span>
                  <span className="font-semibold text-slate-800">
                    {formatWeight(quote.totalWeightGrams ?? 0)}
                  </span>
                </div>
              )}
              {quote && matchedZone && (
                <div className="flex justify-between text-slate-600">
                  <span>
                    {t("cart.delivery")} ({tLabel(matchedZone.name)})
                  </span>
                  <span className="font-semibold text-slate-900">
                    {quote.shippingFee === 0
                      ? t("common.free")
                      : formatBdt(quote.shippingFee)}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between border-t border-slate-200 pt-2 text-sm font-extrabold text-slate-900">
                <span>{t("cart.estimatedTotal")}</span>
                <span className="text-lg text-[#F05C4F]">
                  {formatBdt(quote ? quote.totalAmount : summary.total)}
                </span>
              </div>
              {quoteError && (
                <p className="mt-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-[11px] font-medium text-red-700">
                  {quoteError}
                </p>
              )}
            </div>

            <div className="mt-3.5 flex flex-col gap-2">
              <button
                type="button"
                disabled={summary.selectedCount === 0}
                onClick={() => {
                  setCartDrawerOpen(false);
                  router.push("/checkout");
                }}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#F05C4F] to-[#ff6a5b] py-3 text-sm font-bold text-white shadow-md shadow-[#F05C4F]/25 transition-all hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <span>{t("cart.proceedCheckout")}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <Link
                href="/cart"
                onClick={() => setCartDrawerOpen(false)}
                className="block text-center text-xs font-bold text-[#128C7E] hover:underline"
              >
                {t("cart.viewFullCart")}
              </Link>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
