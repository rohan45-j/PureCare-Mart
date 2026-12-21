"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Package } from "lucide-react";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { SafeImage } from "@/components/storefront/SafeImage";
import { formatWeight } from "@/lib/shipping/weight-and-location";
import { formatBdt } from "@/lib/utils/format";

interface OrderSummaryDto {
  id: string;
  orderNumber: string;
  orderStatus: string;
  paymentMethod: string;
  paymentStatus: string;
  totalAmount: string | number;
  totalWeightGrams?: number;
  shippingZoneName: string;
  trackingNumber: string | null;
  createdAt: string;
  items: Array<{
    id: string;
    productTitle: string;
    variantLabel: string;
    imageUrl?: string | null;
    quantity: number;
    unitWeightGrams?: number;
    lineTotal: string | number;
    product?: {
      slug?: string | null;
      images?: Array<{ url: string }>;
    } | null;
  }>;
}

export default function CustomerOrdersPage() {
  const router = useRouter();
  const { locale, t, tLabel } = useLocale();
  const [orders, setOrders] = useState<OrderSummaryDto[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/account/orders", { cache: "no-store" })
      .then(async (res) => {
        if (res.status === 401) {
          router.push("/login?navigateFrom=/account/orders");
          return null;
        }
        return res.json();
      })
      .then((json) => {
        if (json?.success && Array.isArray(json.data)) {
          setOrders(json.data);
        }
      })
      .finally(() => setLoading(false));
  }, [router]);

  return (
    <div className="mx-auto max-w-[1340px] px-3 py-6 md:px-4 md:py-8">
      <div className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link
            href="/account"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 text-slate-600 hover:border-[#F05C4F]"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <h1 className="text-2xl font-bold text-[#222222]">{t("account.orderHistory")}</h1>
        </div>
      </div>

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          {t("common.loading")}
        </div>
      ) : orders.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
          <Package className="mx-auto h-12 w-12 text-slate-300" />
          <p className="mt-3 text-base font-bold text-[#222222]">
            {t("account.noOrders")}
          </p>
          <Link
            href="/products"
            className="mt-4 inline-block rounded bg-[#F05C4F] px-6 py-2.5 text-sm font-bold text-white"
          >
            {t("cart.browseProducts")}
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <div
              key={order.id}
              className="rounded-xl border border-slate-200 bg-white p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <Link
                    href={`/account/orders/${order.orderNumber}`}
                    className="text-base font-extrabold text-[#F05C4F] hover:underline"
                  >
                    {order.orderNumber}
                  </Link>
                  <p className="text-xs text-slate-500">
                    Placed on {new Date(order.createdAt).toLocaleDateString()} •{" "}
                    {order.shippingZoneName}
                    {(order.totalWeightGrams ?? 0) > 0
                      ? ` • Weight: ${formatWeight(order.totalWeightGrams ?? 0)}`
                      : ""}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-[#E6F4F1] px-3 py-1 text-xs font-bold text-[#128C7E]">
                    {tLabel(order.orderStatus)}
                  </span>
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                    {order.paymentMethod} ({tLabel(order.paymentStatus)})
                  </span>
                  <span className="text-base font-bold text-[#222222]">
                    {formatBdt(order.totalAmount)}
                  </span>
                  <Link
                    href={`/account/orders/${order.orderNumber}`}
                    className="rounded-lg bg-[#F05C4F] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#df4d40]"
                  >
                    {locale === "bn" ? "ট্র্যাক করুন" : "Track Order"}
                  </Link>
                </div>
              </div>

              <div className="mt-3 divide-y divide-slate-100 text-sm">
                {order.items.map((item) => {
                  const thumb =
                    item.imageUrl || item.product?.images?.[0]?.url || null;
                  const productHref = item.product?.slug
                    ? `/product/${item.product.slug}`
                    : null;

                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 py-2.5"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-white sm:h-14 sm:w-14">
                          <SafeImage
                            src={thumb}
                            alt={item.productTitle}
                            className="h-full w-full object-contain p-1"
                          />
                        </div>
                        <div className="min-w-0">
                          {productHref ? (
                            <Link
                              href={productHref}
                              className="line-clamp-2 font-semibold text-[#222222] transition-colors hover:text-[#F05C4F]"
                            >
                              {item.productTitle}
                            </Link>
                          ) : (
                            <p className="line-clamp-2 font-semibold text-[#222222]">
                              {item.productTitle}
                            </p>
                          )}
                          <p className="text-xs text-slate-500">
                            {item.variantLabel} × {item.quantity}
                            {(item.unitWeightGrams ?? 0) > 0
                              ? ` • ${formatWeight((item.unitWeightGrams ?? 0) * item.quantity)}`
                              : ""}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 font-bold text-slate-700">
                        {formatBdt(item.lineTotal)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
