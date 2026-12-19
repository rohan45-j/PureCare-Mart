"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle2, Truck } from "lucide-react";
import { SafeImage } from "@/components/storefront/SafeImage";
import { formatWeight } from "@/lib/shipping/weight-and-location";
import { formatBdt } from "@/lib/utils/format";

interface OrderDetailDto {
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  shippingAddress: string;
  shippingCity: string;
  shippingArea: string | null;
  shippingZoneName: string;
  shippingMethodName: string;
  subtotal: string | number;
  productDiscount: string | number;
  couponDiscount: string | number;
  shippingFee: string | number;
  totalWeightGrams?: number;
  totalAmount: string | number;
  paymentMethod: string;
  paymentStatus: string;
  orderStatus: string;
  trackingNumber: string | null;
  createdAt: string;
  items: Array<{
    id: string;
    productTitle: string;
    variantLabel: string;
    sku: string;
    imageUrl?: string | null;
    quantity: number;
    unitWeightGrams?: number;
    unitSalePrice: string | number;
    lineTotal: string | number;
    product?: {
      slug?: string | null;
      images?: Array<{ url: string }>;
    } | null;
  }>;
  statusHistory: Array<{
    id: string;
    toStatus: string;
    note: string | null;
    createdAt: string;
  }>;
}

export default function CustomerOrderDetailPage() {
  const params = useParams<{ orderNumber: string }>();
  const router = useRouter();
  const [order, setOrder] = useState<OrderDetailDto | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/account/orders/${params.orderNumber}`, { cache: "no-store" })
      .then(async (res) => {
        if (res.status === 401) {
          router.push(`/login?navigateFrom=/account/orders/${params.orderNumber}`);
          return null;
        }
        return res.json();
      })
      .then((json) => {
        if (json?.success) setOrder(json.data);
      })
      .finally(() => setLoading(false));
  }, [params.orderNumber, router]);

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-center text-sm text-slate-500">
        Loading order details...
      </div>
    );
  }

  if (!order) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-center">
        <p className="text-base font-bold">Order not found</p>
        <Link
          href="/account/orders"
          className="mt-4 inline-block text-sm font-semibold text-[#F05C4F] hover:underline"
        >
          Back to Order History
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/account/orders"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 text-slate-600 hover:border-[#F05C4F]"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="text-xl font-extrabold text-[#F05C4F]">
              Order {order.orderNumber}
            </h1>
            <p className="text-xs text-slate-500">
              Placed on {new Date(order.createdAt).toLocaleString()}
            </p>
          </div>
        </div>

        <span className="rounded-full bg-[#E6F4F1] px-4 py-1.5 text-xs font-bold text-[#128C7E]">
          {order.orderStatus}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 text-sm">
          <h2 className="mb-3 font-bold text-[#222222]">Delivery Details</h2>
          <p className="font-semibold">{order.customerName}</p>
          <p className="text-slate-600">{order.customerPhone}</p>
          <p className="mt-1 text-slate-600">
            {order.shippingAddress}
            {order.shippingArea ? `, ${order.shippingArea}` : ""},{" "}
            {order.shippingCity}
          </p>
          <p className="mt-2 text-xs text-slate-500">
            {order.shippingZoneName} • {order.shippingMethodName}
          </p>
          {order.trackingNumber && (
            <p className="mt-2 flex items-center gap-1.5 text-xs font-bold text-[#128C7E]">
              <Truck className="h-4 w-4" />
              <span>Tracking: {order.trackingNumber}</span>
            </p>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 text-sm">
          <h2 className="mb-3 font-bold text-[#222222]">Payment Summary</h2>
          <div className="space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">Method / Status:</span>
              <span className="font-bold">
                {order.paymentMethod} ({order.paymentStatus})
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Subtotal:</span>
              <span>{formatBdt(order.subtotal)}</span>
            </div>
            <div className="flex justify-between text-[#128C7E]">
              <span>Product Discount:</span>
              <span>- {formatBdt(order.productDiscount)}</span>
            </div>
            {Number(order.couponDiscount) > 0 && (
              <div className="flex justify-between text-[#128C7E]">
                <span>Coupon Discount:</span>
                <span>- {formatBdt(order.couponDiscount)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-slate-500">Delivery Charge:</span>
              <span>{formatBdt(order.shippingFee)}</span>
            </div>
            {(order.totalWeightGrams ?? 0) > 0 && (
              <div className="flex justify-between">
                <span className="text-slate-500">Total Parcel Weight:</span>
                <span className="font-semibold text-slate-800">
                  {formatWeight(order.totalWeightGrams ?? 0)}
                </span>
              </div>
            )}
            <div className="flex justify-between border-t pt-2 text-sm font-extrabold">
              <span>Total:</span>
              <span className="text-[#F05C4F]">
                {formatBdt(order.totalAmount)}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-6 rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="mb-3 text-sm font-bold text-[#222222]">Items</h2>
        <div className="divide-y divide-slate-100 text-sm">
          {order.items.map((item) => {
            const thumb = item.imageUrl || item.product?.images?.[0]?.url || null;
            const productHref = item.product?.slug
              ? `/product/${item.product.slug}`
              : null;

            return (
              <div
                key={item.id}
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
                      {item.variantLabel} (SKU: {item.sku}) × {item.quantity}
                      {(item.unitWeightGrams ?? 0) > 0
                        ? ` • ${formatWeight((item.unitWeightGrams ?? 0) * item.quantity)}`
                        : ""}
                    </p>
                  </div>
                </div>
                <span className="shrink-0 font-bold">
                  {formatBdt(item.lineTotal)}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="mt-6 rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="mb-3 text-sm font-bold text-[#222222]">
          Order Status Timeline
        </h2>
        <div className="space-y-3">
          {order.statusHistory.map((h) => (
            <div key={h.id} className="flex items-start gap-3 text-xs">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#128C7E]" />
              <div>
                <p className="font-bold text-[#222222]">{h.toStatus}</p>
                {h.note && <p className="text-slate-600">{h.note}</p>}
                <p className="text-[11px] text-slate-400">
                  {new Date(h.createdAt).toLocaleString()}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
