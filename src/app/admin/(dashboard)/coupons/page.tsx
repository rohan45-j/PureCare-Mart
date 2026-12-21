"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Edit2, Plus, Trash2 } from "lucide-react";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { formatBdt } from "@/lib/utils/format";
import { AccessDeniedCard } from "@/components/admin/AccessDeniedCard";
import {
  AdminTablePagination,
  useClientPagination,
} from "@/components/admin/AdminTablePagination";
import { useAdmin } from "@/components/admin/AdminProviders";
import { useLocale } from "@/components/i18n/LocaleProvider";

interface CouponDto {
  id: string;
  code: string;
  description: string | null;
  discountType: "PERCENTAGE" | "FIXED";
  discountValue: string | number;
  minOrderAmount: string | number | null;
  maxDiscountAmount: string | number | null;
  usageLimit: number | null;
  usedCount: number;
  endsAt: string | null;
  isActive: boolean;
}

export default function AdminCouponsPage() {
  const { hasPermission, notify, confirm } = useAdmin();
  const { locale, t } = useLocale();
  const canRead = hasPermission(PERMISSIONS.COUPONS_READ);
  const canWrite = hasPermission(PERMISSIONS.COUPONS_WRITE);
  const canDelete = hasPermission(PERMISSIONS.COUPONS_DELETE);

  const [coupons, setCoupons] = useState<CouponDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [code, setCode] = useState("");
  const [description, setDescription] = useState("");
  const [discountType, setDiscountType] = useState<"FIXED" | "PERCENTAGE">("FIXED");
  const [discountValue, setDiscountValue] = useState("");
  const [minOrderAmount, setMinOrderAmount] = useState("");
  const [maxDiscountAmount, setMaxDiscountAmount] = useState("");
  const [usageLimit, setUsageLimit] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [isActive, setIsActive] = useState(true);
  const {
    page,
    limit,
    total,
    totalPages,
    paginatedItems: visibleCoupons,
    setPage,
    setLimit,
  } = useClientPagination(coupons, 25);

  const load = useCallback(async () => {
    if (!canRead) return;
    setLoading(true);
    try {
      const res = await fetch("/api/admin/coupons", { cache: "no-store" });
      const json = await res.json();
      if (res.ok && json.success) setCoupons(json.data ?? []);
    } finally {
      setLoading(false);
    }
  }, [canRead]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!canRead) return <AccessDeniedCard permission={PERMISSIONS.COUPONS_READ} />;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const payload = {
      code,
      description: description || null,
      discountType,
      discountValue: Number(discountValue),
      minOrderAmount: minOrderAmount ? Number(minOrderAmount) : null,
      maxDiscountAmount: maxDiscountAmount ? Number(maxDiscountAmount) : null,
      usageLimit: usageLimit ? Number(usageLimit) : null,
      endsAt: endsAt ? new Date(endsAt).toISOString() : null,
      isActive,
    };

    const res = await fetch(
      editingId ? `/api/admin/coupons/${editingId}` : "/api/admin/coupons",
      {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );
    const json = await res.json();
    if (!res.ok || !json.success) {
      notify(json.error?.message || "Failed to save coupon", "error");
      return;
    }
    notify(editingId ? "Coupon updated" : "Coupon created");
    setEditingId(null);
    setCode("");
    setDescription("");
    setDiscountValue("");
    setMinOrderAmount("");
    setMaxDiscountAmount("");
    setUsageLimit("");
    setEndsAt("");
    await load();
  }

  async function handleDelete(c: CouponDto) {
    const ok = await confirm({
      title: "Delete Coupon",
      message: `Delete promo code "${c.code}"?`,
      confirmLabel: "Delete",
    });
    if (!ok) return;
    const res = await fetch(`/api/admin/coupons/${c.id}`, { method: "DELETE" });
    if (res.ok) {
      notify("Coupon deleted");
      await load();
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{t("admin.nav.coupons")}</h1>
        <p className="text-xs text-slate-500">
          {locale === "bn"
            ? "নির্দিষ্ট বা শতাংশ ছাড়ের প্রোমো কোড ও মেয়াদ পরিচালনা করুন"
            : "Create fixed or percentage promo codes with minimum spend, caps, and expiry dates"}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[360px_1fr]">
        {canWrite && (
          <form
            onSubmit={handleSubmit}
            className="h-fit space-y-3 rounded-xl border border-slate-200 bg-white p-5 text-xs"
          >
            <h2 className="text-sm font-bold text-slate-900">
              {editingId
                ? locale === "bn" ? "কুপন এডিট" : "Edit Coupon"
                : locale === "bn" ? "নতুন কুপন" : "Create Coupon"}
            </h2>
            <input
              required
              placeholder="Coupon Code (e.g. WELCOME100) *"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              className="h-9 w-full rounded border border-slate-300 px-3 uppercase"
            />
            <input
              placeholder="Description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="h-9 w-full rounded border border-slate-300 px-3"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={discountType}
                onChange={(e) =>
                  setDiscountType(e.target.value as "FIXED" | "PERCENTAGE")
                }
                className="h-9 rounded border border-slate-300 px-2"
              >
                <option value="FIXED">Fixed (৳)</option>
                <option value="PERCENTAGE">Percentage (%)</option>
              </select>
              <input
                type="number"
                required
                min="1"
                placeholder="Value *"
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
                className="h-9 rounded border border-slate-300 px-3"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min="0"
                placeholder="Min Order (৳)"
                value={minOrderAmount}
                onChange={(e) => setMinOrderAmount(e.target.value)}
                className="h-9 rounded border border-slate-300 px-3"
              />
              <input
                type="number"
                min="1"
                placeholder="Max Discount (৳)"
                value={maxDiscountAmount}
                onChange={(e) => setMaxDiscountAmount(e.target.value)}
                className="h-9 rounded border border-slate-300 px-3"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min="1"
                placeholder="Usage Limit"
                value={usageLimit}
                onChange={(e) => setUsageLimit(e.target.value)}
                className="h-9 rounded border border-slate-300 px-3"
              />
              <input
                type="date"
                value={endsAt}
                onChange={(e) => setEndsAt(e.target.value)}
                className="h-9 rounded border border-slate-300 px-2"
              />
            </div>
            <label className="flex items-center gap-2 font-semibold">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
              />
              <span>Active</span>
            </label>
            <button
              type="submit"
              className="flex w-full items-center justify-center gap-1 rounded-lg bg-[#F05C4F] py-2 font-bold text-white"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{editingId ? "Update Coupon" : "Create Coupon"}</span>
            </button>
          </form>
        )}

        <div className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white">
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Loading coupons...
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-xs">
              <thead className="border-b bg-slate-50 font-bold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Discount</th>
                  <th className="px-4 py-3">Usage</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleCoupons.map((c) => (
                  <tr key={c.id}>
                    <td className="px-4 py-3 font-extrabold text-[#F05C4F]">
                      {c.code}
                      <p className="font-normal text-[11px] text-slate-500">
                        {c.description || "No description"}
                      </p>
                    </td>
                    <td className="px-4 py-3 font-semibold">
                      {c.discountType === "PERCENTAGE"
                        ? `${c.discountValue}%`
                        : formatBdt(c.discountValue)}
                    </td>
                    <td className="px-4 py-3">
                      {c.usedCount} / {c.usageLimit ?? "∞"}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 font-bold ${
                          c.isActive
                            ? "bg-emerald-100 text-[#128C7E]"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {c.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex gap-1">
                        {canWrite && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(c.id);
                              setCode(c.code);
                              setDescription(c.description ?? "");
                              setDiscountType(c.discountType);
                              setDiscountValue(String(c.discountValue));
                              setMinOrderAmount(
                                c.minOrderAmount ? String(c.minOrderAmount) : ""
                              );
                              setMaxDiscountAmount(
                                c.maxDiscountAmount
                                  ? String(c.maxDiscountAmount)
                                  : ""
                              );
                              setUsageLimit(
                                c.usageLimit ? String(c.usageLimit) : ""
                              );
                              setEndsAt(
                                c.endsAt ? c.endsAt.slice(0, 10) : ""
                              );
                              setIsActive(c.isActive);
                            }}
                            className="rounded p-1.5 text-slate-600 hover:bg-slate-100"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => void handleDelete(c)}
                            className="rounded p-1.5 text-slate-600 hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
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
            itemLabel="coupons"
          />
        </div>
      </div>
    </div>
  );
}
