"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Eye, Search, X } from "lucide-react";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { formatBdt } from "@/lib/utils/format";
import { AccessDeniedCard } from "@/components/admin/AccessDeniedCard";
import { AdminTablePagination } from "@/components/admin/AdminTablePagination";
import { useAdmin } from "@/components/admin/AdminProviders";
import { useLocale } from "@/components/i18n/LocaleProvider";

interface CustomerRowDto {
  id: string;
  name: string;
  email: string | null;
  phone: string;
  status: "ACTIVE" | "SUSPENDED";
  orderCount: number;
  lifetimeSpend: number;
  createdAt: string;
}

interface CustomerDetailDto {
  id: string;
  name: string;
  email: string | null;
  phone: string;
  status: "ACTIVE" | "SUSPENDED";
  addresses: Array<{ id: string; label: string; addressLine: string; city: string }>;
  orders: Array<{
    id: string;
    orderNumber: string;
    orderStatus: string;
    totalAmount: string | number;
    createdAt: string;
    items?: Array<{
      id: string;
      productTitle: string;
      quantity: number;
      imageUrl?: string | null;
      product?: { images?: Array<{ url: string }> } | null;
    }>;
  }>;
}

export default function AdminCustomersPage() {
  const { hasPermission, notify, confirm } = useAdmin();
  const { locale, t } = useLocale();
  const canRead = hasPermission(PERMISSIONS.CUSTOMERS_READ);
  const canWrite = hasPermission(PERMISSIONS.CUSTOMERS_WRITE);

  const [customers, setCustomers] = useState<CustomerRowDto[]>([]);
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState<CustomerDetailDto | null>(null);

  const load = useCallback(async () => {
    if (!canRead) return;
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
      });
      if (q.trim()) params.set("q", q.trim());
      const res = await fetch(`/api/admin/customers?${params.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setCustomers(json.data ?? []);
        setTotal(json.meta?.total ?? (json.data?.length ?? 0));
        setTotalPages(json.meta?.totalPages ?? 1);
      }
    } finally {
      setLoading(false);
    }
  }, [canRead, page, limit, q]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!canRead) {
    return <AccessDeniedCard permission={PERMISSIONS.CUSTOMERS_READ} />;
  }

  async function viewCustomer(id: string) {
    const res = await fetch(`/api/admin/customers/${id}`, { cache: "no-store" });
    const json = await res.json();
    if (res.ok && json.success) setDetail(json.data);
  }

  async function toggleStatus(c: CustomerRowDto) {
    const next = c.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
    const ok = await confirm({
      title: next === "SUSPENDED" ? "Suspend Customer" : "Reactivate Customer",
      message: `Are you sure you want to change ${c.name}'s account status to ${next}?`,
      confirmLabel: next === "SUSPENDED" ? "Suspend" : "Reactivate",
      danger: next === "SUSPENDED",
    });
    if (!ok) return;

    const res = await fetch(`/api/admin/customers/${c.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: next }),
    });
    const json = await res.json().catch(() => null);
    if (res.ok && json?.success) {
      notify(`Customer ${next.toLowerCase()}`);
      await load();
    } else {
      notify(json?.error?.message || "Failed to update customer", "error");
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{t("admin.nav.customers")}</h1>
        <p className="text-xs text-slate-500">
          {locale === "bn"
            ? "ক্রেতাদের প্রোফাইল, ঠিকানা, অর্ডার ইতিহাস এবং অ্যাকাউন্ট অবস্থা দেখুন"
            : "View customer profiles, addresses, order history, and account status"}
        </p>
      </div>

      <div className="flex h-10 max-w-md items-center rounded-xl border border-slate-200 bg-white px-3">
        <Search className="mr-2 h-4 w-4 text-slate-400" />
        <input
          type="search"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
          placeholder={locale === "bn" ? "নাম, মোবাইল বা ইমেইল দিয়ে খুঁজুন..." : "Search name, phone, or email..."}
          className="w-full text-xs focus:outline-none"
        />
      </div>

      <div className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">
            {t("common.loading")}
          </div>
        ) : customers.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            {t("admin.noSearchMatches")}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-xs">
              <thead className="border-b bg-slate-50 font-bold text-slate-600">
                <tr>
                  <th className="px-4 py-3">{locale === "bn" ? "ক্রেতা" : "Customer"}</th>
                  <th className="px-4 py-3">{locale === "bn" ? "যোগাযোগ" : "Contact"}</th>
                  <th className="px-4 py-3">{t("admin.nav.orders")}</th>
                  <th className="px-4 py-3">{locale === "bn" ? "মোট খরচ" : "Lifetime Spend"}</th>
                  <th className="px-4 py-3">{t("common.status")}</th>
                  <th className="px-4 py-3 text-right">{t("common.actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {customers.map((c) => (
                  <tr key={c.id}>
                    <td className="px-4 py-3 font-bold text-slate-900">
                      {c.name}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      <p>{c.phone}</p>
                      <p className="text-[11px] text-slate-400">
                        {c.email || "No email"}
                      </p>
                    </td>
                    <td className="px-4 py-3">{c.orderCount}</td>
                    <td className="px-4 py-3 font-bold text-[#128C7E]">
                      {formatBdt(c.lifetimeSpend)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                          c.status === "ACTIVE"
                            ? "bg-emerald-100 text-[#128C7E]"
                            : "bg-red-100 text-red-700"
                        }`}
                      >
                        {c.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex gap-2">
                        <button
                          type="button"
                          onClick={() => void viewCustomer(c.id)}
                          className="inline-flex items-center gap-1 rounded border px-2.5 py-1 text-[11px] font-semibold"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>Profile</span>
                        </button>
                        {canWrite && (
                          <button
                            type="button"
                            onClick={() => void toggleStatus(c)}
                            className="rounded border px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-[#F05C4F]"
                          >
                            {c.status === "ACTIVE" ? "Suspend" : "Reactivate"}
                          </button>
                        )}
                      </div>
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
          itemLabel="customers"
        />
      </div>

      {detail && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 text-xs shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b pb-3">
              <div>
                <h2 className="text-lg font-bold">{detail.name}</h2>
                <p className="text-slate-500">
                  {detail.phone} • {detail.email || "No email"}
                </p>
              </div>
              <button type="button" onClick={() => setDetail(null)}>
                <X className="h-5 w-5" />
              </button>
            </div>

            <h3 className="mb-2 font-bold text-slate-800">Saved Addresses</h3>
            {detail.addresses.length === 0 ? (
              <p className="mb-4 text-slate-400">No saved addresses.</p>
            ) : (
              <div className="mb-4 space-y-2">
                {detail.addresses.map((a) => (
                  <div key={a.id} className="rounded border p-2.5">
                    <span className="font-bold">{a.label}:</span> {a.addressLine},{" "}
                    {a.city}
                  </div>
                ))}
              </div>
            )}

            <h3 className="mb-2 font-bold text-slate-800">Order History</h3>
            {detail.orders.length === 0 ? (
              <p className="text-slate-400">No orders placed yet.</p>
            ) : (
              <div className="divide-y rounded border">
                {detail.orders.map((o) => (
                  <div key={o.id} className="space-y-2 p-2.5">
                    <div className="flex justify-between">
                      <span className="font-bold text-[#F05C4F]">
                        {o.orderNumber} ({o.orderStatus})
                      </span>
                      <span className="font-bold">
                        {formatBdt(o.totalAmount)}
                      </span>
                    </div>
                    {o.items && o.items.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {o.items.map((item) => (
                          <div
                            key={item.id}
                            className="flex items-center gap-1.5 rounded border border-slate-100 bg-slate-50 px-2 py-1 text-[11px]"
                          >
                            <img
                              src={
                                item.imageUrl ||
                                item.product?.images?.[0]?.url ||
                                "/images/product-placeholder.svg"
                              }
                              alt={item.productTitle}
                              className="h-6 w-6 shrink-0 rounded bg-white object-contain"
                            />
                            <span className="max-w-[180px] truncate text-slate-700">
                              {item.productTitle}
                            </span>
                            <span className="text-slate-400">×{item.quantity}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
