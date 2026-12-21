"use client";

import React, { useCallback, useEffect, useState } from "react";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { formatBdt } from "@/lib/utils/format";
import { AccessDeniedCard } from "@/components/admin/AccessDeniedCard";
import { AdminTablePagination } from "@/components/admin/AdminTablePagination";
import { useAdmin } from "@/components/admin/AdminProviders";
import { useLocale } from "@/components/i18n/LocaleProvider";

interface PaymentTxDto {
  id: string;
  provider: string;
  providerTrxId: string | null;
  amount: string | number;
  currency: string;
  status: string;
  createdAt: string;
  order: {
    orderNumber: string;
    customerName: string;
    customerPhone: string;
  };
}

export default function AdminPaymentsPage() {
  const { hasPermission, notify } = useAdmin();
  const { locale } = useLocale();
  const canRead = hasPermission(PERMISSIONS.PAYMENTS_READ);
  const canWrite = hasPermission(PERMISSIONS.PAYMENTS_WRITE);
  const canSettingsWrite = hasPermission(PERMISSIONS.SETTINGS_WRITE);

  const [txs, setTxs] = useState<PaymentTxDto[]>([]);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const [codEnabled, setCodEnabled] = useState(true);
  const [bkashEnabled, setBkashEnabled] = useState(true);
  const [gatewayMode, setGatewayMode] = useState<"sandbox" | "live">("sandbox");

  const load = useCallback(async () => {
    if (!canRead) return;
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
      });
      const [payRes, setRes] = await Promise.all([
        fetch(`/api/admin/payments?${params.toString()}`, { cache: "no-store" }),
        fetch("/api/admin/settings", { cache: "no-store" }).catch(() => null),
      ]);
      const payJson = await payRes.json();
      if (payRes.ok && payJson.success) {
        setTxs(payJson.data ?? []);
        setTotal(payJson.meta?.total ?? (payJson.data?.length ?? 0));
        setTotalPages(payJson.meta?.totalPages ?? 1);
      }

      if (setRes && setRes.ok) {
        const setJson = await setRes.json();
        const cfg = setJson?.data?.paymentConfig as Record<string, unknown> | null;
        if (cfg) {
          if (typeof cfg.codEnabled === "boolean") setCodEnabled(cfg.codEnabled);
          if (typeof cfg.bkashEnabled === "boolean") setBkashEnabled(cfg.bkashEnabled);
          if (cfg.mode === "live" || cfg.mode === "sandbox") setGatewayMode(cfg.mode);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [canRead, page, limit]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!canRead) return <AccessDeniedCard permission={PERMISSIONS.PAYMENTS_READ} />;

  async function saveGatewayConfig(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        paymentConfig: {
          codEnabled,
          bkashEnabled,
          mode: gatewayMode,
        },
      }),
    });
    const json = await res.json().catch(() => null);
    if (res.ok && json?.success) notify("Payment configuration saved");
    else notify(json?.error?.message || "Failed to save payment config", "error");
  }

  async function markStatus(paymentId: string, status: "PAID" | "FAILED" | "REFUNDED") {
    const res = await fetch("/api/admin/payments", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ paymentId, status }),
    });
    const json = await res.json().catch(() => null);
    if (res.ok && json?.success) {
      notify(`Payment marked ${status}`);
      await load();
    } else {
      notify(json?.error?.message || "Failed to update payment status", "error");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          {locale === "bn" ? "পেমেন্ট ও গেটওয়ে" : "Payments & Gateways"}
        </h1>
        <p className="text-xs text-slate-500">
          API credentials stay in server env vars (no card data stored). While
          the mode is <b>Test / Sandbox</b>, providers without credentials use
          the built-in simulator (<code>/payment/sandbox</code>) so checkout
          keeps working without charging anyone. See{" "}
          <code>docs/PAYMENT-GATEWAY-INTEGRATION.md</code> to go live.
        </p>
      </div>

      {canSettingsWrite && (
        <form
          onSubmit={saveGatewayConfig}
          className="flex flex-wrap items-center gap-6 rounded-xl border border-slate-200 bg-white p-5 text-xs"
        >
          <label className="flex items-center gap-2 font-semibold">
            <input
              type="checkbox"
              checked={codEnabled}
              onChange={(e) => setCodEnabled(e.target.checked)}
            />
            <span>Cash on Delivery (COD)</span>
          </label>
          <label className="flex items-center gap-2 font-semibold">
            <input
              type="checkbox"
              checked={bkashEnabled}
              onChange={(e) => setBkashEnabled(e.target.checked)}
            />
            <span>bKash Tokenized Checkout</span>
          </label>
          <div className="flex items-center gap-2">
            <span className="font-semibold">Gateway Mode:</span>
            <select
              value={gatewayMode}
              onChange={(e) =>
                setGatewayMode(e.target.value as "sandbox" | "live")
              }
              className="h-8 rounded border px-2"
            >
              <option value="sandbox">Test / Sandbox</option>
              <option value="live">Live Production</option>
            </select>
          </div>
          <button
            type="submit"
            className="rounded-lg bg-[#128C7E] px-4 py-2 font-bold text-white"
          >
            Save Payment Settings
          </button>
        </form>
      )}

      <div className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Loading transactions...
          </div>
        ) : txs.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No payment transactions recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-xs">
              <thead className="border-b bg-slate-50 font-bold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Order #</th>
                  <th className="px-4 py-3">Provider</th>
                  <th className="px-4 py-3">Trx ID</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {txs.map((t) => (
                  <tr key={t.id}>
                    <td className="px-4 py-3 font-bold text-[#F05C4F]">
                      {t.order.orderNumber}
                      <p className="font-normal text-[11px] text-slate-500">
                        {t.order.customerName}
                      </p>
                    </td>
                    <td className="px-4 py-3 font-semibold">{t.provider}</td>
                    <td className="px-4 py-3 text-slate-500">
                      {t.providerTrxId || "—"}
                    </td>
                    <td className="px-4 py-3 font-bold">
                      {formatBdt(t.amount)}
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 font-bold">
                        {t.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {canWrite && (
                        <div className="inline-flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => void markStatus(t.id, "PAID")}
                            className="rounded border border-[#128C7E] px-2 py-1 text-[11px] font-bold text-[#128C7E]"
                          >
                            Mark Paid
                          </button>
                          <button
                            type="button"
                            onClick={() => void markStatus(t.id, "REFUNDED")}
                            className="rounded border border-amber-600 px-2 py-1 text-[11px] font-bold text-amber-700"
                          >
                            Refund
                          </button>
                        </div>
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
          itemLabel="transactions"
        />
      </div>
    </div>
  );
}
