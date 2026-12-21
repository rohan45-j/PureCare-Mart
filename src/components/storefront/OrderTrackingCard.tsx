"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  Package,
  PackageCheck,
  RotateCcw,
  Truck,
  XCircle,
} from "lucide-react";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { SafeImage } from "@/components/storefront/SafeImage";
import { formatWeight } from "@/lib/shipping/weight-and-location";
import { formatBdt } from "@/lib/utils/format";

export interface TrackedOrderDto {
  orderNumber: string;
  customerName?: string | null;
  customerPhone?: string | null;
  shippingAddress?: string | null;
  shippingCity?: string | null;
  shippingArea?: string | null;
  shippingZoneName: string;
  shippingMethodName?: string | null;
  subtotal?: string | number;
  productDiscount?: string | number;
  couponDiscount?: string | number;
  shippingFee?: string | number;
  totalWeightGrams?: number;
  totalAmount: string | number;
  paymentMethod: string;
  paymentStatus: string;
  orderStatus: string;
  trackingNumber: string | null;
  createdAt: string;
  items: Array<{
    id?: string;
    productTitle: string;
    variantLabel: string;
    sku?: string;
    imageUrl?: string | null;
    quantity: number;
    unitWeightGrams?: number;
    lineTotal: string | number;
    product?: {
      slug?: string | null;
      images?: Array<{ url: string }>;
    } | null;
  }>;
  statusHistory: Array<{
    id?: string;
    toStatus: string;
    note: string | null;
    createdAt: string;
  }>;
}

const TRACKING_STEPS = [
  {
    key: "PENDING",
    labelEn: "Order Placed",
    labelBn: "অর্ডার গৃহীত",
    subEn: "Received",
    subBn: "অর্ডার পাওয়া গেছে",
    icon: ClipboardList,
  },
  {
    key: "CONFIRMED",
    labelEn: "Confirmed",
    labelBn: "নিশ্চিত",
    subEn: "Verified",
    subBn: "যাচাই সম্পন্ন",
    icon: CheckCircle2,
  },
  {
    key: "PROCESSING",
    labelEn: "Processing",
    labelBn: "প্রস্তুত হচ্ছে",
    subEn: "Packing items",
    subBn: "প্যাকিং চলছে",
    icon: PackageCheck,
  },
  {
    key: "SHIPPED",
    labelEn: "Shipped",
    labelBn: "পাঠানো হয়েছে",
    subEn: "On the way",
    subBn: "কুরিয়ারে আছে",
    icon: Truck,
  },
  {
    key: "DELIVERED",
    labelEn: "Delivered",
    labelBn: "ডেলিভারি সম্পন্ন",
    subEn: "Completed",
    subBn: "হাতে পৌঁছেছে",
    icon: Package,
  },
] as const;

const STEP_INDEX: Record<string, number> = {
  PENDING: 0,
  CONFIRMED: 1,
  PROCESSING: 2,
  PACKED: 2,
  SHIPPED: 3,
  OUT_FOR_DELIVERY: 3,
  DELIVERED: 4,
};

export function OrderTrackingCard({ order }: { order: TrackedOrderDto }) {
  const { locale, tLabel } = useLocale();
  const [copied, setCopied] = useState(false);

  const isCancelled = order.orderStatus === "CANCELLED";
  const isReturned = order.orderStatus === "RETURNED";
  const currentStepIdx = STEP_INDEX[order.orderStatus] ?? 0;

  const historyTimeByStatus = new Map<string, string>();
  for (const h of order.statusHistory) {
    if (!historyTimeByStatus.has(h.toStatus)) {
      historyTimeByStatus.set(h.toStatus, h.createdAt);
    }
  }

  function copyTracking() {
    if (!order.trackingNumber || typeof navigator === "undefined") return;
    void navigator.clipboard.writeText(order.trackingNumber);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="space-y-5">
      {/* Header + Visual 5-Stage Progress Tracker */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {locale === "bn" ? "অর্ডার নম্বর" : "Order Number"}
            </p>
            <h2 className="mt-0.5 text-xl font-extrabold text-[#F05C4F] sm:text-2xl">
              {order.orderNumber}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {locale === "bn" ? "অর্ডারের সময়:" : "Placed on"}{" "}
              {new Date(order.createdAt).toLocaleString()}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold ${
                isCancelled
                  ? "bg-red-100 text-red-700"
                  : isReturned
                    ? "bg-amber-100 text-amber-800"
                    : "bg-[#E6F4F1] text-[#0F766E]"
              }`}
            >
              {tLabel(order.orderStatus)}
            </span>

            {order.trackingNumber && (
              <button
                type="button"
                onClick={copyTracking}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-800 transition-colors hover:border-[#128C7E] hover:bg-white"
              >
                <Truck className="h-3.5 w-3.5 text-[#128C7E]" />
                <span>{order.trackingNumber}</span>
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-[#128C7E]" />
                ) : (
                  <Copy className="h-3.5 w-3.5 text-slate-400" />
                )}
              </button>
            )}
          </div>
        </div>

        {/* Status Stepper or Exception Banner */}
        {isCancelled || isReturned ? (
          <div
            className={`mt-5 flex items-start gap-3 rounded-xl border p-4 text-sm ${
              isCancelled
                ? "border-red-200 bg-red-50 text-red-900"
                : "border-amber-200 bg-amber-50 text-amber-900"
            }`}
          >
            {isCancelled ? (
              <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
            ) : (
              <RotateCcw className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            )}
            <div>
              <p className="font-bold">
                {isCancelled
                  ? locale === "bn"
                    ? "এই অর্ডারটি বাতিল করা হয়েছে"
                    : "This order has been cancelled"
                  : locale === "bn"
                    ? "এই অর্ডারটি রিটার্ন করা হয়েছে"
                    : "This order has been returned"}
              </p>
              <p className="mt-0.5 text-xs opacity-90">
                {order.statusHistory[0]?.note ||
                  (locale === "bn"
                    ? "বিস্তারিত তথ্যের জন্য নিচের টাইমলাইন দেখুন বা আমাদের সাপোর্টে যোগাযোগ করুন।"
                    : "See the timeline below or contact support if you need help.")}
              </p>
            </div>
          </div>
        ) : (
          <div className="mt-6">
            {/* Desktop horizontal stepper */}
            <div className="hidden md:grid md:grid-cols-5 md:gap-2">
              {TRACKING_STEPS.map((step, idx) => {
                const Icon = step.icon;
                const completed = idx < currentStepIdx;
                const active = idx === currentStepIdx;
                const reached = idx <= currentStepIdx;
                const stepTime =
                  historyTimeByStatus.get(step.key) ||
                  (idx === 0 ? order.createdAt : undefined);

                return (
                  <div
                    key={step.key}
                    className="relative flex flex-col items-center text-center"
                  >
                    {idx > 0 && (
                      <div
                        aria-hidden="true"
                        className={`absolute left-[-50%] top-5 h-1 w-full -translate-y-1/2 ${
                          idx <= currentStepIdx ? "bg-[#128C7E]" : "bg-slate-200"
                        }`}
                      />
                    )}
                    <div
                      className={`relative z-10 flex h-10 w-10 items-center justify-center rounded-full border-2 transition-all ${
                        completed
                          ? "border-[#128C7E] bg-[#128C7E] text-white"
                          : active
                            ? "border-[#F05C4F] bg-[#FEF2F2] text-[#F05C4F] ring-4 ring-[#F05C4F]/15"
                            : "border-slate-300 bg-white text-slate-400"
                      }`}
                    >
                      {completed ? (
                        <Check className="h-5 w-5 stroke-[2.5]" />
                      ) : (
                        <Icon className="h-4.5 w-4.5" />
                      )}
                    </div>
                    <p
                      className={`mt-2.5 text-xs font-bold ${
                        reached ? "text-slate-900" : "text-slate-400"
                      }`}
                    >
                      {locale === "bn" ? step.labelBn : step.labelEn}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {stepTime
                        ? new Date(stepTime).toLocaleDateString()
                        : locale === "bn"
                          ? step.subBn
                          : step.subEn}
                    </p>
                  </div>
                );
              })}
            </div>

            {/* Mobile vertical stepper */}
            <div className="space-y-4 md:hidden">
              {TRACKING_STEPS.map((step, idx) => {
                const Icon = step.icon;
                const completed = idx < currentStepIdx;
                const active = idx === currentStepIdx;
                const reached = idx <= currentStepIdx;
                const stepTime =
                  historyTimeByStatus.get(step.key) ||
                  (idx === 0 ? order.createdAt : undefined);

                return (
                  <div key={step.key} className="relative flex items-start gap-3">
                    {idx < TRACKING_STEPS.length - 1 && (
                      <div
                        aria-hidden="true"
                        className={`absolute left-4 top-8 h-[calc(100%-8px)] w-0.5 ${
                          idx < currentStepIdx ? "bg-[#128C7E]" : "bg-slate-200"
                        }`}
                      />
                    )}
                    <div
                      className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 ${
                        completed
                          ? "border-[#128C7E] bg-[#128C7E] text-white"
                          : active
                            ? "border-[#F05C4F] bg-[#FEF2F2] text-[#F05C4F]"
                            : "border-slate-300 bg-white text-slate-400"
                      }`}
                    >
                      {completed ? (
                        <Check className="h-4 w-4 stroke-[2.5]" />
                      ) : (
                        <Icon className="h-3.5 w-3.5" />
                      )}
                    </div>
                    <div className="flex flex-1 items-center justify-between pt-1">
                      <div>
                        <p
                          className={`text-xs font-bold ${
                            reached ? "text-slate-900" : "text-slate-400"
                          }`}
                        >
                          {locale === "bn" ? step.labelBn : step.labelEn}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {locale === "bn" ? step.subBn : step.subEn}
                        </p>
                      </div>
                      {stepTime && (
                        <span className="text-[11px] font-medium text-slate-500">
                          {new Date(stepTime).toLocaleDateString()}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Delivery Details + Payment Summary */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm shadow-xs">
          <h3 className="mb-3 font-bold text-slate-900">
            {locale === "bn" ? "ডেলিভারি তথ্য" : "Delivery Details"}
          </h3>
          {order.customerName && (
            <p className="font-semibold text-slate-900">{order.customerName}</p>
          )}
          {order.customerPhone && (
            <p className="text-slate-600">{order.customerPhone}</p>
          )}
          {order.shippingAddress && (
            <p className="mt-1 text-slate-600">
              {order.shippingAddress}
              {order.shippingArea ? `, ${order.shippingArea}` : ""}
              {order.shippingCity ? `, ${order.shippingCity}` : ""}
            </p>
          )}
          <p className="mt-2 text-xs font-medium text-slate-500">
            {tLabel(order.shippingZoneName)}
            {order.shippingMethodName ? ` • ${order.shippingMethodName}` : ""}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm shadow-xs">
          <h3 className="mb-3 font-bold text-slate-900">
            {locale === "bn" ? "পেমেন্ট সারাংশ" : "Payment Summary"}
          </h3>
          <div className="space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">
                {locale === "bn" ? "মাধ্যম / অবস্থা:" : "Method / Status:"}
              </span>
              <span className="font-bold text-slate-900">
                {order.paymentMethod} ({tLabel(order.paymentStatus)})
              </span>
            </div>
            {order.subtotal !== undefined && (
              <div className="flex justify-between">
                <span className="text-slate-500">
                  {locale === "bn" ? "সাবটোটাল:" : "Subtotal:"}
                </span>
                <span>{formatBdt(order.subtotal)}</span>
              </div>
            )}
            {Number(order.productDiscount ?? 0) > 0 && (
              <div className="flex justify-between text-[#128C7E]">
                <span>{locale === "bn" ? "পণ্য ছাড়:" : "Product Discount:"}</span>
                <span>- {formatBdt(order.productDiscount!)}</span>
              </div>
            )}
            {Number(order.couponDiscount ?? 0) > 0 && (
              <div className="flex justify-between text-[#128C7E]">
                <span>{locale === "bn" ? "কুপন ছাড়:" : "Coupon Discount:"}</span>
                <span>- {formatBdt(order.couponDiscount!)}</span>
              </div>
            )}
            {order.shippingFee !== undefined && (
              <div className="flex justify-between">
                <span className="text-slate-500">
                  {locale === "bn" ? "ডেলিভারি চার্জ:" : "Delivery Charge:"}
                </span>
                <span>{formatBdt(order.shippingFee)}</span>
              </div>
            )}
            {(order.totalWeightGrams ?? 0) > 0 && (
              <div className="flex justify-between">
                <span className="text-slate-500">
                  {locale === "bn" ? "মোট ওজন:" : "Total Parcel Weight:"}
                </span>
                <span className="font-semibold text-slate-800">
                  {formatWeight(order.totalWeightGrams ?? 0)}
                </span>
              </div>
            )}
            <div className="flex justify-between border-t border-slate-100 pt-2 text-sm font-extrabold">
              <span>{locale === "bn" ? "সর্বমোট:" : "Total:"}</span>
              <span className="text-[#F05C4F]">
                {formatBdt(order.totalAmount)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Items */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <h3 className="mb-3 text-sm font-bold text-slate-900">
          {locale === "bn" ? "অর্ডারকৃত পণ্য" : "Ordered Items"} ({order.items.length})
        </h3>
        <div className="divide-y divide-slate-100 text-sm">
          {order.items.map((item, idx) => {
            const thumb = item.imageUrl || item.product?.images?.[0]?.url || null;
            const productHref = item.product?.slug
              ? `/product/${item.product.slug}`
              : null;

            return (
              <div
                key={item.id ?? idx}
                className="flex items-center justify-between gap-3 py-3"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-white">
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
                        className="line-clamp-2 font-semibold text-slate-900 transition-colors hover:text-[#F05C4F]"
                      >
                        {item.productTitle}
                      </Link>
                    ) : (
                      <p className="line-clamp-2 font-semibold text-slate-900">
                        {item.productTitle}
                      </p>
                    )}
                    <p className="text-xs text-slate-500">
                      {item.variantLabel}
                      {item.sku ? ` (SKU: ${item.sku})` : ""} × {item.quantity}
                      {(item.unitWeightGrams ?? 0) > 0
                        ? ` • ${formatWeight((item.unitWeightGrams ?? 0) * item.quantity)}`
                        : ""}
                    </p>
                  </div>
                </div>
                <span className="shrink-0 font-bold text-slate-900">
                  {formatBdt(item.lineTotal)}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Status History Timeline */}
      {order.statusHistory.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h3 className="mb-3 text-sm font-bold text-slate-900">
            {locale === "bn" ? "স্ট্যাটাস ইতিহাস" : "Order Status Timeline"}
          </h3>
          <div className="space-y-3">
            {order.statusHistory.map((h, idx) => (
              <div key={h.id ?? idx} className="flex items-start gap-3 text-xs">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#128C7E]" />
                <div>
                  <p className="font-bold text-slate-900">
                    {tLabel(h.toStatus)}
                  </p>
                  {h.note && <p className="text-slate-600">{h.note}</p>}
                  <p className="text-[11px] text-slate-400">
                    {new Date(h.createdAt).toLocaleString()}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
