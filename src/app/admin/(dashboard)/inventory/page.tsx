"use client";

import React, { useCallback, useEffect, useState } from "react";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { AccessDeniedCard } from "@/components/admin/AccessDeniedCard";
import { AdminTablePagination } from "@/components/admin/AdminTablePagination";
import { useAdmin } from "@/components/admin/AdminProviders";
import { useLocale } from "@/components/i18n/LocaleProvider";

interface InventoryDto {
  id: string;
  variantId: string;
  quantityOnHand: number;
  lowStockThreshold: number;
  variant: {
    sku: string;
    title: string;
    product: { id: string; title: string };
  };
  transactions: Array<{
    id: string;
    type: string;
    quantityDelta: number;
    balanceAfter: number;
    note: string | null;
    createdAt: string;
  }>;
}

export default function AdminInventoryPage() {
  const { hasPermission, notify } = useAdmin();
  const { locale } = useLocale();
  const canRead = hasPermission(PERMISSIONS.INVENTORY_READ);
  const canWrite = hasPermission(PERMISSIONS.INVENTORY_WRITE);

  const [items, setItems] = useState<InventoryDto[]>([]);
  const [filter, setFilter] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const [adjusting, setAdjusting] = useState<InventoryDto | null>(null);
  const [delta, setDelta] = useState("10");
  const [note, setNote] = useState("");
  const [type, setType] = useState<"RESTOCK" | "MANUAL_ADJUSTMENT">("RESTOCK");

  const load = useCallback(async () => {
    if (!canRead) return;
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
      });
      if (filter) params.set("filter", filter);
      const res = await fetch(`/api/admin/inventory?${params.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setItems(json.data ?? []);
        setTotal(json.meta?.total ?? (json.data?.length ?? 0));
        setTotalPages(json.meta?.totalPages ?? 1);
      }
    } finally {
      setLoading(false);
    }
  }, [canRead, page, limit, filter]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!canRead) {
    return <AccessDeniedCard permission={PERMISSIONS.INVENTORY_READ} />;
  }

  async function handleAdjust(e: React.FormEvent) {
    e.preventDefault();
    if (!adjusting) return;
    const res = await fetch("/api/admin/inventory/adjust", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        variantId: adjusting.variantId,
        quantityDelta: Number(delta),
        type,
        note,
      }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      notify(json.error?.message || "Stock adjustment failed", "error");
      return;
    }
    notify("Stock adjusted and logged");
    setAdjusting(null);
    setNote("");
    await load();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {locale === "bn" ? "ইনভেন্টরি ব্যবস্থাপনা" : "Inventory Management"}
          </h1>
          <p className="text-xs text-slate-500">
            {locale === "bn"
              ? "স্টক পরিমাণ, কম/শেষ স্টক রিপোর্ট, ম্যানুয়াল সমন্বয় ও লগ"
              : "Stock levels, low/out-of-stock reports, manual adjustments, and ledger logs"}
          </p>
        </div>

        <div className="flex gap-2">
          {[
            { k: "", label: locale === "bn" ? "সব স্টক" : "All Stock" },
            { k: "low", label: locale === "bn" ? "কম স্টক" : "Low Stock" },
            { k: "out", label: locale === "bn" ? "স্টক শেষ" : "Out of Stock" },
          ].map((f) => (
            <button
              key={f.k}
              type="button"
              onClick={() => {
                setFilter(f.k);
                setPage(1);
              }}
              className={`rounded-lg px-3.5 py-2 text-xs font-bold ${
                filter === f.k
                  ? "bg-[#F05C4F] text-white"
                  : "border bg-white text-slate-700"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Loading inventory...
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] text-left text-xs">
              <thead className="border-b bg-slate-50 font-bold text-slate-600">
                <tr>
                  <th className="px-4 py-3">SKU / Product</th>
                  <th className="px-4 py-3">On Hand</th>
                  <th className="px-4 py-3">Recent Ledger Activity</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((inv) => (
                  <tr key={inv.id}>
                    <td className="px-4 py-3">
                      <p className="font-bold text-slate-900">
                        {inv.variant.product.title}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {inv.variant.sku} • {inv.variant.title}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-bold ${
                          inv.quantityOnHand <= 0
                            ? "bg-red-100 text-red-700"
                            : inv.quantityOnHand <= inv.lowStockThreshold
                              ? "bg-amber-100 text-amber-700"
                              : "bg-emerald-100 text-[#128C7E]"
                        }`}
                      >
                        {inv.quantityOnHand}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {inv.transactions[0] ? (
                        <span className="text-[11px] text-slate-600">
                          {inv.transactions[0].type} (
                          {inv.transactions[0].quantityDelta > 0 ? "+" : ""}
                          {inv.transactions[0].quantityDelta}) —{" "}
                          {inv.transactions[0].note || "System"}
                        </span>
                      ) : (
                        <span className="text-slate-400">No entries</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {canWrite && (
                        <button
                          type="button"
                          onClick={() => setAdjusting(inv)}
                          className="rounded bg-[#128C7E] px-3 py-1.5 text-[11px] font-bold text-white"
                        >
                          Adjust Stock
                        </button>
                      )}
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
          itemLabel="SKUs"
        />
      </div>

      {adjusting && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleAdjust}
            className="w-full max-w-md space-y-3 rounded-xl bg-white p-6 text-xs shadow-2xl"
          >
            <h3 className="text-base font-bold text-slate-900">
              Adjust Stock: {adjusting.variant.sku}
            </h3>
            <p className="text-slate-500">
              Current Stock: <strong>{adjusting.quantityOnHand}</strong>
            </p>
            <select
              value={type}
              onChange={(e) =>
                setType(e.target.value as "RESTOCK" | "MANUAL_ADJUSTMENT")
              }
              className="h-9 w-full rounded border border-slate-300 px-2"
            >
              <option value="RESTOCK">Restock (+)</option>
              <option value="MANUAL_ADJUSTMENT">Manual Adjustment (+/-)</option>
            </select>
            <input
              type="number"
              required
              placeholder="Quantity delta (e.g. 25 or -3)"
              value={delta}
              onChange={(e) => setDelta(e.target.value)}
              className="h-9 w-full rounded border border-slate-300 px-3"
            />
            <input
              required
              placeholder="Reason note *"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="h-9 w-full rounded border border-slate-300 px-3"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAdjusting(null)}
                className="rounded border px-4 py-2 font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded bg-[#F05C4F] px-4 py-2 font-bold text-white"
              >
                Apply Adjustment
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
