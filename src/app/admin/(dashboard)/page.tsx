import React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  DollarSign,
  Package,
  ShoppingBag,
  Users,
} from "lucide-react";
import { getAdminAuthContext } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { formatBdt } from "@/lib/utils/format";
import { getAdminDashboardAnalytics } from "@/services/cms.service";
import { AccessDeniedCard } from "@/components/admin/AccessDeniedCard";
import { getServerI18n } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

export default async function AdminOverviewPage() {
  const [{ locale, t, tLabel }, admin] = await Promise.all([
    getServerI18n(),
    getAdminAuthContext(),
  ]);
  if (!admin) return null;

  const allowed =
    admin.roleSlug === "super-admin" ||
    admin.permissions.has(PERMISSIONS.ANALYTICS_READ);

  if (!allowed) {
    return <AccessDeniedCard permission={PERMISSIONS.ANALYTICS_READ} />;
  }

  const data = await getAdminDashboardAnalytics();
  const maxTrendRev = Math.max(
    1,
    ...data.revenueTrend.map((d) => d.revenue)
  );
  const maxTrendOrders = Math.max(
    1,
    ...data.revenueTrend.map((d) => d.orders)
  );

  const kpiCards = [
    {
      label: locale === "bn" ? "মোট আয়" : "Total Revenue",
      value: formatBdt(data.kpis.grossRevenue),
      icon: DollarSign,
      tone: "bg-emerald-50 text-[#128C7E]",
    },
    {
      label: locale === "bn" ? "মোট অর্ডার" : "Total Orders",
      value: String(data.kpis.totalOrders),
      icon: ShoppingBag,
      tone: "bg-rose-50 text-[#F05C4F]",
    },
    {
      label: locale === "bn" ? "মোট ক্রেতা" : "Total Customers",
      value: String(data.kpis.activeCustomers),
      icon: Users,
      tone: "bg-blue-50 text-blue-600",
    },
    {
      label: locale === "bn" ? "মোট পণ্য" : "Total Products",
      value: String(data.kpis.totalProducts),
      icon: Package,
      tone: "bg-indigo-50 text-indigo-600",
    },
    {
      label: locale === "bn" ? "অপেক্ষমান অর্ডার" : "Pending Orders",
      value: String(data.kpis.pendingOrders),
      icon: Clock,
      tone: "bg-amber-50 text-amber-600",
    },
    {
      label: locale === "bn" ? "সম্পন্ন অর্ডার" : "Completed Orders",
      value: String(data.kpis.completedOrders),
      icon: CheckCircle2,
      tone: "bg-emerald-50 text-emerald-600",
    },
    {
      label: locale === "bn" ? "কম স্টক সতর্কতা" : "Low Stock Alerts",
      value: String(data.kpis.lowStockCount),
      icon: AlertTriangle,
      tone: "bg-red-50 text-red-600",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {locale === "bn" ? "ড্যাশবোর্ড সারাংশ" : "Dashboard Overview"}
          </h1>
          <p className="text-xs text-slate-500">
            {locale === "bn"
              ? "ডাটাবেজের রিয়েল-টাইম অর্ডার ও বিক্রয় পরিসংখ্যান"
              : "Real-time metrics calculated from PostgreSQL commerce records"}
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/admin/orders"
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#F05C4F] hover:text-[#F05C4F] hover:shadow-xs active:scale-95"
          >
            {locale === "bn" ? "অর্ডার পরিচালনা" : "Manage Orders"}
          </Link>
          <Link
            href="/admin/products"
            className="rounded-xl bg-[#F05C4F] px-4 py-2 text-xs font-bold text-white shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#df4d40] hover:shadow-sm active:scale-95"
          >
            {locale === "bn" ? "+ পণ্য যোগ করুন" : "+ Add Product"}
          </Link>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpiCards.map((card, idx) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              style={{ animationDelay: `${idx * 45}ms` }}
              className="animate-fade-up group flex min-w-0 items-center justify-between gap-2 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs transition-all duration-300 ease-out hover:-translate-y-1 hover:border-slate-300 hover:shadow-md"
            >
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-slate-500">
                  {card.label}
                </p>
                <p className="mt-1 truncate text-xl font-extrabold text-slate-900 xl:text-2xl">
                  {card.value}
                </p>
              </div>
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-110 xl:h-11 xl:w-11 ${card.tone}`}
              >
                <Icon className="h-5 w-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Revenue & Sales Charts (30-Day Real DB Trend) */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900">
              {locale === "bn" ? "আয়ের ধারা (গত ৩০ দিন)" : "Revenue Trend (Last 30 Days)"}
            </h2>
            <span className="text-xs font-semibold text-[#128C7E]">
              {locale === "bn" ? "গড় অর্ডার:" : "Avg Order:"} {formatBdt(data.kpis.averageOrderValue)}
            </span>
          </div>
          {data.revenueTrend.length === 0 ? (
            <p className="py-12 text-center text-xs text-slate-400">
              No completed or active orders in the last 30 days yet.
            </p>
          ) : (
            <div className="flex h-44 items-end gap-2 overflow-x-auto pt-4">
              {data.revenueTrend.map((d) => {
                const pct = Math.max(8, Math.round((d.revenue / maxTrendRev) * 100));
                return (
                  <div
                    key={d.date}
                    title={`${d.date}: ${formatBdt(d.revenue)}`}
                    className="flex h-full min-w-[24px] flex-1 flex-col items-center justify-end gap-1"
                  >
                    <div className="flex w-full flex-1 items-end justify-center">
                      <div
                        className="w-full max-w-[36px] rounded-t bg-[#128C7E] transition-all hover:bg-[#0e7367]"
                        style={{ height: `${pct}%` }}
                      />
                    </div>
                    <span className="shrink-0 text-[9px] text-slate-400">
                      {d.date.slice(5)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900">
              {locale === "bn" ? "দৈনিক অর্ডার সংখ্যা" : "Daily Sales Volume (Orders)"}
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {data.statusBreakdown.map((s) => (
                <span
                  key={s.status}
                  className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600"
                >
                  {tLabel(s.status)}: {s.count}
                </span>
              ))}
            </div>
          </div>
          {data.revenueTrend.length === 0 ? (
            <p className="py-12 text-center text-xs text-slate-400">
              No sales data recorded in the last 30 days yet.
            </p>
          ) : (
            <div className="flex h-44 items-end gap-2 overflow-x-auto pt-4">
              {data.revenueTrend.map((d) => {
                const pct = Math.max(8, Math.round((d.orders / maxTrendOrders) * 100));
                return (
                  <div
                    key={d.date}
                    title={`${d.date}: ${d.orders} orders`}
                    className="flex h-full min-w-[24px] flex-1 flex-col items-center justify-end gap-1"
                  >
                    <div className="flex w-full flex-1 items-end justify-center">
                      <div
                        className="w-full max-w-[36px] rounded-t bg-[#F05C4F] transition-all hover:bg-[#df4d40]"
                        style={{ height: `${pct}%` }}
                      />
                    </div>
                    <span className="shrink-0 text-[9px] text-slate-400">
                      {d.date.slice(5)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Recent Orders + Top Selling Products */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.4fr_1fr]">
        <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">
              {locale === "bn" ? "সাম্প্রতিক অর্ডার" : "Recent Orders"}
            </h2>
            <Link
              href="/admin/orders"
              className="text-xs font-semibold text-[#F05C4F] hover:underline"
            >
              {t("common.viewAll")}
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[440px] text-left text-xs">
              <thead className="border-b border-slate-100 text-slate-500">
                <tr>
                  <th className="py-2 pr-3">{locale === "bn" ? "অর্ডার #" : "Order #"}</th>
                  <th className="py-2 pr-3">{locale === "bn" ? "ক্রেতা" : "Customer"}</th>
                  <th className="py-2 pr-3">{t("common.status")}</th>
                  <th className="py-2 text-right">{locale === "bn" ? "পরিমাণ" : "Amount"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.recentOrders.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-slate-400">
                      No orders placed yet.
                    </td>
                  </tr>
                ) : (
                  data.recentOrders.map((o) => (
                    <tr key={o.id}>
                      <td className="py-2.5 pr-3 font-bold text-[#F05C4F]">
                        <Link href={`/admin/orders?q=${o.orderNumber}`}>
                          {o.orderNumber}
                        </Link>
                      </td>
                      <td className="py-2.5 pr-3 text-slate-700">
                        {o.customerName}
                      </td>
                      <td className="py-2.5 pr-3">
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                          {o.orderStatus}
                        </span>
                      </td>
                      <td className="py-2.5 text-right font-bold text-slate-900">
                        {formatBdt(Number(o.totalAmount))}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="mb-3 text-sm font-bold text-slate-900">
            {locale === "bn" ? "সর্বাধিক বিক্রিত পণ্য" : "Top Selling Products"}
          </h2>
          {data.topSellingProducts.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">
              No product sales recorded yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 text-xs">
              {data.topSellingProducts.map((tp) => (
                <div
                  key={tp.productId}
                  className="flex items-center justify-between py-2.5"
                >
                  <div className="min-w-0 pr-3">
                    <p className="truncate font-semibold text-slate-800">
                      {tp.title}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {tp.unitsSold} units sold
                    </p>
                  </div>
                  <span className="shrink-0 font-bold text-[#128C7E]">
                    {formatBdt(tp.revenue)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Low Stock Watchlist + Recent Admin Activities */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">
              {locale === "bn" ? "কম স্টক তালিকা" : "Low Stock Watchlist"}
            </h2>
            <Link
              href="/admin/inventory?filter=low"
              className="text-xs font-semibold text-[#128C7E] hover:underline"
            >
              {locale === "bn" ? "স্টক আপডেট" : "Adjust Stock"}
            </Link>
          </div>
          {data.lowStockItems.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">
              All variants are adequately stocked.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 text-xs">
              {data.lowStockItems.map((inv) => (
                <div
                  key={inv.id}
                  className="flex items-center justify-between py-2.5"
                >
                  <div>
                    <p className="font-semibold text-slate-800">
                      {inv.variant.product.title}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      SKU: {inv.variant.sku}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      inv.quantityOnHand <= 0
                        ? "bg-red-100 text-red-700"
                        : "bg-amber-100 text-amber-700"
                    }`}
                  >
                    {inv.quantityOnHand} left
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="mb-3 text-sm font-bold text-slate-900">
            {locale === "bn" ? "সাম্প্রতিক অ্যাডমিন কার্যক্রম" : "Recent Admin Activities"}
          </h2>
          {data.recentActivities.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">
              No administrative audit events logged yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 text-xs">
              {data.recentActivities.map((act) => (
                <div
                  key={act.id}
                  className="flex items-center justify-between py-2.5"
                >
                  <div>
                    <p className="font-semibold text-slate-800">{act.action}</p>
                    <p className="text-[11px] text-slate-500">
                      {act.actorAdmin?.name || act.actorEmail || "System"} •{" "}
                      {act.entityType}
                    </p>
                  </div>
                  <span className="text-[11px] text-slate-400">
                    {new Date(act.createdAt).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
