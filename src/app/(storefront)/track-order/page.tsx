"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  Hash,
  PackageSearch,
  Phone,
  Search,
} from "lucide-react";
import { useLocale } from "@/components/i18n/LocaleProvider";
import {
  OrderTrackingCard,
  type TrackedOrderDto,
} from "@/components/storefront/OrderTrackingCard";
import { useStorefront } from "@/components/storefront/StorefrontProviders";

interface QuickOrderRow {
  id: string;
  orderNumber: string;
  orderStatus: string;
  createdAt: string;
}

function TrackOrderContent() {
  const searchParams = useSearchParams();
  const { customer } = useStorefront();
  const { locale, t, tLabel } = useLocale();

  const initialOrder = searchParams.get("orderNumber") ?? "";
  const initialPhone = searchParams.get("phone") ?? "";

  const [orderNumber, setOrderNumber] = useState(initialOrder);
  const [phone, setPhone] = useState(initialPhone);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [order, setOrder] = useState<TrackedOrderDto | null>(null);
  const [recentOrders, setRecentOrders] = useState<QuickOrderRow[]>([]);

  const lookupOrder = useCallback(
    async (targetOrderNum: string, targetPhone: string) => {
      const cleanOrder = targetOrderNum.trim().toUpperCase();
      const cleanPhone = targetPhone.trim();
      if (!cleanOrder) return;

      setLoading(true);
      setErrorMsg(null);
      try {
        const qs = new URLSearchParams({ orderNumber: cleanOrder });
        if (cleanPhone) qs.set("phone", cleanPhone);
        const res = await fetch(`/api/storefront/orders/track?${qs.toString()}`, {
          cache: "no-store",
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          setOrder(null);
          setErrorMsg(
            json.error?.message ||
              (locale === "bn"
                ? "অর্ডারটি খুঁজে পাওয়া যায়নি। অর্ডার নম্বর ও মোবাইল নম্বর যাচাই করুন।"
                : "Order not found. Please check your order number and mobile number.")
          );
          return;
        }
        setOrder(json.data);
      } catch {
        setErrorMsg(
          locale === "bn"
            ? "অর্ডার ট্র্যাক করার সময় নেটওয়ার্ক সমস্যা হয়েছে।"
            : "Network error while tracking order."
        );
      } finally {
        setLoading(false);
      }
    },
    [locale]
  );

  // Load recent orders shortcut if logged in
  useEffect(() => {
    if (!customer) {
      setRecentOrders([]);
      return;
    }
    fetch("/api/account/orders", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json?.success && Array.isArray(json.data)) {
          setRecentOrders(json.data.slice(0, 5));
        }
      })
      .catch(() => {});
  }, [customer]);

  // Auto-track when URL query has ?orderNumber=... (either with phone or logged-in)
  useEffect(() => {
    if (initialOrder && (initialPhone || customer)) {
      void lookupOrder(initialOrder, initialPhone);
    }
  }, [initialOrder, initialPhone, customer, lookupOrder]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    void lookupOrder(orderNumber, phone);
  }

  return (
    <div className="mx-auto max-w-4xl px-3 py-6 sm:px-6 md:py-10">
      {/* Lookup Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex items-start gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[#E6F4F1] text-[#128C7E]">
            <PackageSearch className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900 sm:text-2xl">
              {t("account.trackOrder")}
            </h1>
            <p className="mt-0.5 text-xs text-slate-600 sm:text-sm">
              {t("account.trackSubtitle")}
            </p>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-[1fr_1fr_auto]"
        >
          <div>
            <label
              htmlFor="track-order-number"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              {t("account.orderNumber")} *
            </label>
            <div className="relative">
              <Hash className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <input
                id="track-order-number"
                type="text"
                required
                placeholder="ORD-20261221-XXXX"
                value={orderNumber}
                onChange={(e) => setOrderNumber(e.target.value.toUpperCase())}
                className="h-10 w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 text-sm font-semibold uppercase text-slate-900 placeholder:font-normal placeholder:text-slate-400 focus:border-[#128C7E] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="track-order-phone"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              {t("checkout.mobileNumber")}{" "}
              {customer ? (
                <span className="font-normal text-slate-400">
                  ({t("common.optional")})
                </span>
              ) : (
                ""
              )}
            </label>
            <div className="relative">
              <Phone className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <input
                id="track-order-phone"
                type="tel"
                required={!customer}
                placeholder="01XXXXXXXXX"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 text-sm font-semibold text-slate-900 placeholder:font-normal placeholder:text-slate-400 focus:border-[#128C7E] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              disabled={loading}
              className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-[#F05C4F] px-5 text-sm font-bold text-white shadow-xs transition-colors hover:bg-[#df4d40] disabled:opacity-60 sm:w-auto"
            >
              <Search className="h-4 w-4" />
              <span>{loading ? t("common.loading") : t("account.trackBtn")}</span>
            </button>
          </div>
        </form>

        {/* Quick Select Recent Orders for Logged-In Users */}
        {recentOrders.length > 0 && (
          <div className="mt-4 border-t border-slate-100 pt-3.5">
            <p className="mb-2 text-xs font-semibold text-slate-600">
              {locale === "bn" ? "আপনার সাম্প্রতিক অর্ডার:" : "Your Recent Orders:"}
            </p>
            <div className="flex flex-wrap gap-2">
              {recentOrders.map((ro) => (
                <button
                  key={ro.id}
                  type="button"
                  onClick={() => {
                    setOrderNumber(ro.orderNumber);
                    void lookupOrder(ro.orderNumber, phone);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold transition-colors ${
                    order?.orderNumber === ro.orderNumber
                      ? "border-[#128C7E] bg-[#E6F4F1] text-[#0F766E]"
                      : "border-slate-200 bg-slate-50 text-slate-700 hover:border-[#F05C4F]"
                  }`}
                >
                  <span>{ro.orderNumber}</span>
                  <span className="text-[10px] font-semibold opacity-75">
                    ({tLabel(ro.orderStatus)})
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {errorMsg && (
        <div className="mt-5 flex items-center gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {order && (
        <div className="mt-6">
          <OrderTrackingCard order={order} />
        </div>
      )}

      {!order && !errorMsg && !loading && (
        <div className="mt-6 rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-8 text-center text-xs text-slate-500">
          {locale === "bn"
            ? "অর্ডার কনফার্মেশন পেজ বা SMS থেকে পাওয়া অর্ডার নম্বর দিয়ে লাইভ স্ট্যাটাস দেখুন।"
            : "Enter the order number shown after checkout to view live order confirmation, packing, shipping, and delivery updates."}
          {customer && (
            <div className="mt-3">
              <Link
                href="/account/orders"
                className="font-bold text-[#128C7E] hover:underline"
              >
                {t("account.orderHistory")} →
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function TrackOrderPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-4xl px-4 py-12 text-center text-sm text-slate-500">
          Loading...
        </div>
      }
    >
      <TrackOrderContent />
    </Suspense>
  );
}
