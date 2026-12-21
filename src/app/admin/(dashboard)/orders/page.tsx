"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Eye, Printer, Search, X } from "lucide-react";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { formatWeight } from "@/lib/shipping/weight-and-location";
import { formatBdt } from "@/lib/utils/format";
import { AccessDeniedCard } from "@/components/admin/AccessDeniedCard";
import { AdminTablePagination } from "@/components/admin/AdminTablePagination";
import { useAdmin } from "@/components/admin/AdminProviders";
import { useLocale } from "@/components/i18n/LocaleProvider";

interface OrderDto {
  id: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string | null;
  shippingAddress: string;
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
  payments: Array<{ id: string; status: string; provider: string }>;
}

const STATUSES = [
  "PENDING",
  "CONFIRMED",
  "PROCESSING",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
  "RETURNED",
];

export default function AdminOrdersPage() {
  const { hasPermission, notify, confirm } = useAdmin();
  const { locale, t, tLabel } = useLocale();
  const canRead = hasPermission(PERMISSIONS.ORDERS_READ);
  const canWrite = hasPermission(PERMISSIONS.ORDERS_WRITE);
  const canPaymentWrite = hasPermission(PERMISSIONS.PAYMENTS_WRITE);

  const [orders, setOrders] = useState<OrderDto[]>([]);
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const [selected, setSelected] = useState<OrderDto | null>(null);
  const [nextStatus, setNextStatus] = useState("CONFIRMED");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [statusNote, setStatusNote] = useState("");

  const load = useCallback(async () => {
    if (!canRead) return;
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
      });
      if (q.trim()) params.set("q", q.trim());
      if (statusFilter) params.set("status", statusFilter);

      const res = await fetch(`/api/admin/orders?${params.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setOrders(json.data ?? []);
        setTotal(json.meta?.total ?? (json.data?.length ?? 0));
        setTotalPages(json.meta?.totalPages ?? 1);
      }
    } finally {
      setLoading(false);
    }
  }, [canRead, page, limit, q, statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!canRead) return <AccessDeniedCard permission={PERMISSIONS.ORDERS_READ} />;

  async function handleStatusUpdate(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;

    if (nextStatus === "CANCELLED" || nextStatus === "RETURNED") {
      const ok = await confirm({
        title: `${nextStatus} Order`,
        message: `Transitioning ${selected.orderNumber} to ${nextStatus} will automatically restore item stock. Continue?`,
        confirmLabel: `Mark ${nextStatus}`,
      });
      if (!ok) return;
    }

    const res = await fetch(`/api/admin/orders/${selected.id}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        orderStatus: nextStatus,
        trackingNumber: trackingNumber || undefined,
        note: statusNote || undefined,
      }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      notify(json.error?.message || "Status update failed", "error");
      return;
    }
    notify("Order status updated");
    setSelected(json.data);
    await load();
  }

  async function handlePaymentStatus(
    paymentId: string,
    status: "PAID" | "REFUNDED"
  ) {
    if (status === "REFUNDED") {
      const ok = await confirm({
        title: "Process Refund Status",
        message: "Mark this payment transaction as REFUNDED?",
        confirmLabel: "Mark Refunded",
      });
      if (!ok) return;
    }
    const res = await fetch("/api/admin/payments", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ paymentId, status }),
    });
    const json = await res.json();
    if (res.ok && json.success) {
      notify(`Payment marked ${status}`);
      await load();
      setSelected((prev) =>
        prev ? { ...prev, paymentStatus: status } : null
      );
    } else {
      notify(json.error?.message || "Failed to update payment", "error");
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          {locale === "bn" ? "অর্ডার পরিচালনা" : "Order Management"}
        </h1>
        <p className="text-xs text-slate-500">
          {locale === "bn"
            ? "ডেলিভারি ট্র্যাকিং, ইনভয়েস প্রিন্ট এবং অর্ডার ও রিফান্ড স্ট্যাটাস পরিচালনা করুন"
            : "Track fulfillment, print invoices, update tracking numbers, and manage cancellations/refunds"}
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-3.5">
        <div className="flex h-9 w-full min-w-0 flex-1 items-center rounded-lg border border-slate-200 px-3 sm:min-w-[220px]">
          <Search className="mr-2 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder={
              locale === "bn"
                ? "অর্ডার নম্বর, মোবাইল বা ক্রেতার নাম খুঁজুন..."
                : "Search order #, phone, or customer name..."
            }
            className="w-full text-xs focus:outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="h-9 rounded-lg border border-slate-200 px-3 text-xs font-medium"
        >
          <option value="">{locale === "bn" ? "সব স্ট্যাটাস" : "All Statuses"}</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {tLabel(s)}
            </option>
          ))}
        </select>
      </div>

      {/* Orders Table */}
      <div className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">
            {t("common.loading")}
          </div>
        ) : orders.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            {t("admin.noSearchMatches")}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead className="border-b bg-slate-50 font-bold text-slate-600">
                <tr>
                  <th className="px-4 py-3">{locale === "bn" ? "অর্ডার #" : "Order #"}</th>
                  <th className="px-4 py-3">{locale === "bn" ? "ক্রেতা" : "Customer"}</th>
                  <th className="px-4 py-3">{locale === "bn" ? "এলাকা / পেমেন্ট" : "Zone / Payment"}</th>
                  <th className="px-4 py-3">{t("common.status")}</th>
                  <th className="px-4 py-3 text-right">{t("cart.total")}</th>
                  <th className="px-4 py-3 text-right">{t("common.actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orders.map((o) => (
                  <tr key={o.id}>
                    <td className="px-4 py-3 font-bold text-[#F05C4F]">
                      {o.orderNumber}
                      <p className="text-[11px] font-normal text-slate-400">
                        {new Date(o.createdAt).toLocaleDateString()}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">
                        {o.customerName}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {o.customerPhone}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      <p>{o.shippingZoneName}</p>
                      <p className="text-[11px]">
                        {o.paymentMethod} • {o.paymentStatus}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
                        {o.orderStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-slate-900">
                      {formatBdt(o.totalAmount)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setSelected(o);
                          setNextStatus(o.orderStatus);
                          setTrackingNumber(o.trackingNumber ?? "");
                          setStatusNote("");
                        }}
                        className="inline-flex items-center gap-1 rounded bg-slate-900 px-2.5 py-1.5 text-[11px] font-bold text-white"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>Manage</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <AdminTablePagination
          page={page}
          limit={limit}
          total={total}
          totalPages={totalPages}
          onPageChange={setPage}
          onLimitChange={setLimit}
          itemLabel="orders"
        />
      </div>

      {/* Order Detail & Invoice Modal */}
      {selected && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 p-4">
          <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 text-xs shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b pb-3">
              <div>
                <h2 className="text-lg font-extrabold text-[#F05C4F]">
                  Invoice &amp; Order: {selected.orderNumber}
                </h2>
                <p className="text-slate-500">
                  {selected.customerName} ({selected.customerPhone}) •{" "}
                  {selected.shippingAddress}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="flex items-center gap-1 rounded border px-3 py-1.5 font-semibold hover:bg-slate-50"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>Print Invoice</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="p-1 text-slate-400 hover:text-slate-700"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <table className="mb-4 w-full border-b text-left">
              <thead className="border-b bg-slate-50 text-slate-500">
                <tr>
                  <th className="p-2">Item</th>
                  <th className="p-2">SKU</th>
                  <th className="p-2">Qty</th>
                  <th className="p-2 text-right">Line Total</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {selected.items.map((item) => {
                  const thumb =
                    item.imageUrl ||
                    item.product?.images?.[0]?.url ||
                    "/images/product-placeholder.svg";
                  return (
                    <tr key={item.id}>
                      <td className="p-2">
                        <div className="flex items-center gap-2.5">
                          <img
                            src={thumb}
                            alt={item.productTitle}
                            className="h-10 w-10 shrink-0 rounded border border-slate-200 bg-white object-contain p-0.5"
                          />
                          <div>
                            <p className="font-semibold text-slate-900">
                              {item.productTitle}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {item.variantLabel}
                              {(item.unitWeightGrams ?? 0) > 0
                                ? ` • ${formatWeight((item.unitWeightGrams ?? 0) * item.quantity)}`
                                : ""}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="p-2 text-slate-500">{item.sku}</td>
                      <td className="p-2">{item.quantity}</td>
                      <td className="p-2 text-right font-bold">
                        {formatBdt(item.lineTotal)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            <div className="mb-5 flex flex-col items-end space-y-1 text-right">
              <p>Subtotal: {formatBdt(selected.subtotal)}</p>
              <p>Product Discount: - {formatBdt(selected.productDiscount)}</p>
              <p>Coupon Discount: - {formatBdt(selected.couponDiscount)}</p>
              {(selected.totalWeightGrams ?? 0) > 0 && (
                <p>
                  Parcel Weight:{" "}
                  <span className="font-semibold">
                    {formatWeight(selected.totalWeightGrams ?? 0)}
                  </span>
                </p>
              )}
              <p>Delivery Charge: {formatBdt(selected.shippingFee)}</p>
              <p className="text-sm font-extrabold text-[#F05C4F]">
                Grand Total: {formatBdt(selected.totalAmount)}
              </p>
            </div>

            {canWrite && (
              <form
                onSubmit={handleStatusUpdate}
                className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4"
              >
                <h3 className="font-bold text-slate-900">
                  Update Fulfillment Status
                </h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <select
                    value={nextStatus}
                    onChange={(e) => setNextStatus(e.target.value)}
                    className="h-9 rounded border bg-white px-2"
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                  <input
                    placeholder="Tracking Number"
                    value={trackingNumber}
                    onChange={(e) => setTrackingNumber(e.target.value)}
                    className="h-9 rounded border bg-white px-3"
                  />
                  <input
                    placeholder="Internal / status note"
                    value={statusNote}
                    onChange={(e) => setStatusNote(e.target.value)}
                    className="h-9 rounded border bg-white px-3"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  {canPaymentWrite && selected.payments[0] && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          void handlePaymentStatus(
                            selected.payments[0].id,
                            "PAID"
                          )
                        }
                        className="rounded border border-[#128C7E] px-3 py-1.5 font-bold text-[#128C7E]"
                      >
                        Mark Paid
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void handlePaymentStatus(
                            selected.payments[0].id,
                            "REFUNDED"
                          )
                        }
                        className="rounded border border-amber-600 px-3 py-1.5 font-bold text-amber-700"
                      >
                        Mark Refunded
                      </button>
                    </div>
                  )}
                  <button
                    type="submit"
                    className="rounded bg-[#F05C4F] px-5 py-2 font-bold text-white"
                  >
                    Save Status
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
