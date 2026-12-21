import React from "react";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { SafeImage } from "@/components/storefront/SafeImage";
import { prisma } from "@/lib/db/prisma";
import { getServerI18n } from "@/lib/i18n/server";
import { formatWeight } from "@/lib/shipping/weight-and-location";
import { formatBdt } from "@/lib/utils/format";

export const dynamic = "force-dynamic";

export default async function OrderSuccessPage({
  params,
}: {
  params: Promise<{ orderNumber: string }>;
}) {
  const { orderNumber } = await params;
  const { locale, t, tLabel } = await getServerI18n();

  const order = await prisma.order.findUnique({
    where: { orderNumber },
    include: {
      items: {
        include: {
          product: {
            select: {
              slug: true,
              images: {
                orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }],
                take: 1,
                select: { url: true },
              },
            },
          },
        },
      },
    },
  });

  if (!order) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-[#222222]">
          {t("account.orderConfirmed")}
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          {t("account.orderNumber")}: <span className="font-bold">{orderNumber}</span>
        </p>
        <Link
          href="/products"
          className="mt-6 inline-block rounded bg-[#F05C4F] px-6 py-2.5 text-sm font-bold text-white"
        >
          {t("account.continueShopping")}
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 md:py-14">
      <div className="rounded-2xl border border-emerald-200 bg-white p-6 text-center shadow-sm md:p-8">
        <CheckCircle2 className="mx-auto h-14 w-14 text-[#128C7E]" />
        <h1 className="mt-3 text-2xl font-extrabold text-[#222222]">
          {locale === "bn"
            ? `ধন্যবাদ, ${order.customerName}!`
            : `Thank You, ${order.customerName}!`}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          {locale === "bn" ? "আপনার অর্ডার " : "Your order "}
          <span className="font-bold text-[#F05C4F]">{order.orderNumber}</span>
          {locale === "bn" ? " সফলভাবে গৃহীত হয়েছে।" : " has been placed successfully."}
        </p>

        <div className="mt-6 rounded-xl bg-slate-50 p-4 text-left text-sm">
          <div className="flex justify-between py-1">
            <span className="text-slate-500">{t("common.status")}:</span>
            <span className="font-bold text-[#128C7E]">{tLabel(order.orderStatus)}</span>
          </div>
          <div className="flex justify-between py-1">
            <span className="text-slate-500">{t("checkout.paymentMethod")}:</span>
            <span className="font-semibold text-[#222222]">
              {order.paymentMethod} ({tLabel(order.paymentStatus)})
            </span>
          </div>
          <div className="flex justify-between py-1">
            <span className="text-slate-500">{t("checkout.deliveryRegion")}:</span>
            <span className="font-semibold text-[#222222]">
              {tLabel(order.shippingZoneName)}
            </span>
          </div>
          {order.totalWeightGrams > 0 && (
            <div className="flex justify-between py-1">
              <span className="text-slate-500">{t("cart.parcelWeight")}:</span>
              <span className="font-semibold text-[#222222]">
                {formatWeight(order.totalWeightGrams)}
              </span>
            </div>
          )}
          <div className="flex justify-between border-t border-slate-200 pt-2 mt-2 text-base font-bold">
            <span>{t("checkout.totalPayable")}:</span>
            <span className="text-[#F05C4F]">
              {formatBdt(Number(order.totalAmount))}
            </span>
          </div>
        </div>

        {order.items.length > 0 && (
          <div className="mt-5 rounded-xl border border-slate-200 bg-white p-4 text-left">
            <h2 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-500">
              Ordered Items ({order.items.length})
            </h2>
            <div className="divide-y divide-slate-100">
              {order.items.map((item) => {
                const thumb =
                  item.imageUrl || item.product?.images?.[0]?.url || null;
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 py-2 text-xs"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-white">
                        <SafeImage
                          src={thumb}
                          alt={item.productTitle}
                          className="h-full w-full object-contain p-0.5"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-800">
                          {item.productTitle}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {item.variantLabel} × {item.quantity}
                          {item.unitWeightGrams > 0
                            ? ` • ${formatWeight(item.unitWeightGrams * item.quantity)}`
                            : ""}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 font-bold text-slate-900">
                      {formatBdt(Number(item.lineTotal))}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            href={`/track-order?orderNumber=${encodeURIComponent(order.orderNumber)}`}
            className="rounded-xl bg-[#128C7E] px-6 py-2.5 text-sm font-bold text-white shadow-xs hover:bg-[#0e7367]"
          >
            {t("account.trackBtn")}
          </Link>
          <Link
            href="/products"
            className="rounded-xl bg-[#F05C4F] px-6 py-2.5 text-sm font-bold text-white shadow-xs hover:bg-[#df4d40]"
          >
            {t("account.continueShopping")}
          </Link>
          <Link
            href="/account/orders"
            className="rounded-xl border border-slate-300 px-6 py-2.5 text-sm font-bold text-[#222222] hover:border-[#128C7E]"
          >
            {t("account.orderHistory")}
          </Link>
        </div>
      </div>
    </div>
  );
}
