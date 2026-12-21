"use client";

import React, { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { formatBdt } from "@/lib/utils/format";
import { AccessDeniedCard } from "@/components/admin/AccessDeniedCard";
import {
  AdminTablePagination,
  useClientPagination,
} from "@/components/admin/AdminTablePagination";
import { useAdmin } from "@/components/admin/AdminProviders";
import { useLocale } from "@/components/i18n/LocaleProvider";

interface ReportsResponse {
  windowDays: number;
  totalOrders: number;
  completedOrActiveOrders: number;
  totalSales: number;
  totalCouponDiscount: number;
  stockValuation: number;
  dailySales: Array<{ period: string; revenue: number; orders: number }>;
  monthlySales: Array<{ period: string; revenue: number; orders: number }>;
  yearlySales: Array<{ period: string; revenue: number; orders: number }>;
  productPerformance: Array<{
    productId: string;
    title: string;
    unitsSold: number;
    revenue: number;
  }>;
  inventoryAlerts: Array<{
    sku: string;
    productTitle: string;
    variantTitle: string;
    quantityOnHand: number;
    lowStockThreshold: number;
  }>;
  customerReport: Array<{
    id: string;
    name: string;
    phone: string;
    orderCount: number;
    totalSpend: number;
  }>;
}

export default function AdminReportsPage() {
  const { hasPermission } = useAdmin();
  const { locale } = useLocale();
  const [days, setDays] = useState("30");
  const [granularity, setGranularity] = useState<"daily" | "monthly" | "yearly">(
    "daily"
  );
  const [report, setReport] = useState<ReportsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const canRead = hasPermission(PERMISSIONS.REPORTS_READ);

  useEffect(() => {
    if (!canRead) return;
    setLoading(true);
    fetch(`/api/admin/reports?days=${days}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json?.success) setReport(json.data);
      })
      .finally(() => setLoading(false));
  }, [days, canRead]);

  if (!canRead) {
    return <AccessDeniedCard permission={PERMISSIONS.REPORTS_READ} />;
  }

  const series =
    granularity === "monthly"
      ? report?.monthlySales ?? []
      : granularity === "yearly"
        ? report?.yearlySales ?? []
        : report?.dailySales ?? [];

  const {
    page,
    limit,
    total,
    totalPages,
    paginatedItems: visibleSeries,
    setPage,
    setLimit,
  } = useClientPagination(series, 25);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {locale === "bn" ? "রিপোর্ট ও বিশ্লেষণ" : "Reports & Analytics"}
          </h1>
          <p className="text-xs text-slate-500">
            {locale === "bn"
              ? "বিক্রয়, অর্ডার, পণ্যের পারফরম্যান্স, স্টক ভ্যালুয়েশন ও ক্রেতা ব্যয়"
              : "Sales, order, product performance, inventory valuation, and customer spend"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={days}
            onChange={(e) => setDays(e.target.value)}
            className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold"
          >
            <option value="7">{locale === "bn" ? "গত ৭ দিন" : "Last 7 Days"}</option>
            <option value="30">{locale === "bn" ? "গত ৩০ দিন" : "Last 30 Days"}</option>
            <option value="90">{locale === "bn" ? "গত ৯০ দিন" : "Last 90 Days"}</option>
            <option value="365">{locale === "bn" ? "গত ৩৬৫ দিন" : "Last 365 Days"}</option>
          </select>

          <a
            href={`/api/admin/reports?days=${days}&format=csv`}
            className="flex h-9 items-center gap-1.5 rounded-lg bg-[#128C7E] px-4 text-xs font-bold text-white hover:bg-[#0e7367]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{locale === "bn" ? "CSV ডাউনলোড" : "Export CSV"}</span>
          </a>
        </div>
      </div>

      {loading ? (
        <div className="rounded-xl border bg-white p-10 text-center text-sm text-slate-500">
          Generating reports...
        </div>
      ) : report ? (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Net Sales ({days}d)</p>
              <p className="mt-1 text-2xl font-extrabold text-[#128C7E]">
                {formatBdt(report.totalSales)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Orders Count</p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">
                {report.completedOrActiveOrders} / {report.totalOrders}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Coupon Discounts Given</p>
              <p className="mt-1 text-2xl font-extrabold text-[#F05C4F]">
                {formatBdt(report.totalCouponDiscount)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Inventory Valuation</p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">
                {formatBdt(report.stockValuation)}
              </p>
            </div>
          </div>

          {/* Sales Breakdown by Period */}
          <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900">
                Sales Breakdown
              </h2>
              <div className="flex gap-1.5">
                {(["daily", "monthly", "yearly"] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => {
                      setGranularity(g);
                      setPage(1);
                    }}
                    className={`rounded-md px-3 py-1 text-xs font-semibold capitalize ${
                      granularity === g
                        ? "bg-[#F05C4F] text-white"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>

            {series.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-400">
                No sales records in selected period.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[380px] text-left text-xs">
                  <thead className="border-b text-slate-500">
                    <tr>
                      <th className="py-2">Period</th>
                      <th className="py-2">Orders</th>
                      <th className="py-2 text-right">Revenue</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {visibleSeries.map((row) => (
                      <tr key={row.period}>
                        <td className="py-2 font-semibold">{row.period}</td>
                        <td className="py-2">{row.orders}</td>
                        <td className="py-2 text-right font-bold text-[#128C7E]">
                          {formatBdt(row.revenue)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="mt-3 overflow-hidden rounded-lg border border-slate-200">
                  <AdminTablePagination
                    page={page}
                    limit={limit}
                    total={total}
                    totalPages={totalPages}
                    onPageChange={setPage}
                    onLimitChange={setLimit}
                    itemLabel="periods"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            {/* Product Performance */}
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h2 className="mb-3 text-sm font-bold text-slate-900">
                Product Performance
              </h2>
              <div className="divide-y divide-slate-100 text-xs">
                {report.productPerformance.length === 0 ? (
                  <p className="py-4 text-slate-400">No sales yet.</p>
                ) : (
                  report.productPerformance.map((p) => (
                    <div
                      key={p.productId}
                      className="flex items-center justify-between py-2"
                    >
                      <span className="truncate pr-2 font-medium">
                        {p.title} ({p.unitsSold})
                      </span>
                      <span className="font-bold text-[#128C7E]">
                        {formatBdt(p.revenue)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Inventory Report */}
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h2 className="mb-3 text-sm font-bold text-slate-900">
                Inventory Report (Lowest Stock)
              </h2>
              <div className="divide-y divide-slate-100 text-xs">
                {report.inventoryAlerts.map((inv) => (
                  <div
                    key={inv.sku}
                    className="flex items-center justify-between py-2"
                  >
                    <div className="min-w-0 pr-2">
                      <p className="truncate font-semibold">
                        {inv.productTitle}
                      </p>
                      <p className="text-[11px] text-slate-500">{inv.sku}</p>
                    </div>
                    <span className="font-bold text-[#F05C4F]">
                      {inv.quantityOnHand}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Customer Report */}
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h2 className="mb-3 text-sm font-bold text-slate-900">
                Top Customers
              </h2>
              <div className="divide-y divide-slate-100 text-xs">
                {report.customerReport.length === 0 ? (
                  <p className="py-4 text-slate-400">No customers yet.</p>
                ) : (
                  report.customerReport.map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between py-2"
                    >
                      <div>
                        <p className="font-semibold">{c.name}</p>
                        <p className="text-[11px] text-slate-500">
                          {c.orderCount} orders
                        </p>
                      </div>
                      <span className="font-bold text-slate-900">
                        {formatBdt(c.totalSpend)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
