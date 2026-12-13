"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Edit2, Plus, Trash2, X } from "lucide-react";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { formatBdt } from "@/lib/utils/format";
import { AccessDeniedCard } from "@/components/admin/AccessDeniedCard";
import { useAdmin } from "@/components/admin/AdminProviders";

interface ShippingMethodDto {
  id: string;
  shippingZoneId: string;
  name: string;
  code: string;
  fee: string | number;
  freeShippingMin: string | number | null;
  estimatedDays: string | null;
  isDefault: boolean;
  isActive: boolean;
}

interface ShippingZoneDto {
  id: string;
  name: string;
  code: string;
  isDefault: boolean;
  isActive: boolean;
  methods: ShippingMethodDto[];
}

export default function AdminShippingPage() {
  const { hasPermission, notify, confirm } = useAdmin();
  const canRead = hasPermission(PERMISSIONS.SHIPPING_READ);
  const canWrite = hasPermission(PERMISSIONS.SHIPPING_WRITE);

  const [zones, setZones] = useState<ShippingZoneDto[]>([]);
  const [loading, setLoading] = useState(true);

  const [zoneName, setZoneName] = useState("");
  const [zoneCode, setZoneCode] = useState("");

  const [methodZoneId, setMethodZoneId] = useState("");
  const [methodName, setMethodName] = useState("");
  const [methodCode, setMethodCode] = useState("");
  const [fee, setFee] = useState("80");
  const [freeMin, setFreeMin] = useState("");
  const [eta, setEta] = useState("1-2 business days");

  // Edit Method Modal State
  const [editingMethod, setEditingMethod] = useState<ShippingMethodDto | null>(null);
  const [editMethodName, setEditMethodName] = useState("");
  const [editMethodCode, setEditMethodCode] = useState("");
  const [editMethodFee, setEditMethodFee] = useState("");
  const [editMethodFreeMin, setEditMethodFreeMin] = useState("");
  const [editMethodEta, setEditMethodEta] = useState("");
  const [editMethodDefault, setEditMethodDefault] = useState(false);
  const [editMethodActive, setEditMethodActive] = useState(true);
  const [savingMethod, setSavingMethod] = useState(false);

  // Edit Zone Modal State
  const [editingZone, setEditingZone] = useState<ShippingZoneDto | null>(null);
  const [editZoneName, setEditZoneName] = useState("");
  const [editZoneCode, setEditZoneCode] = useState("");
  const [editZoneDefault, setEditZoneDefault] = useState(false);
  const [editZoneActive, setEditZoneActive] = useState(true);
  const [savingZone, setSavingZone] = useState(false);

  const load = useCallback(async () => {
    if (!canRead) return;
    setLoading(true);
    try {
      const res = await fetch("/api/admin/shipping", { cache: "no-store" });
      const json = await res.json();
      if (res.ok && json.success) {
        setZones(json.data ?? []);
        if (!methodZoneId && json.data?.[0]) setMethodZoneId(json.data[0].id);
      }
    } finally {
      setLoading(false);
    }
  }, [canRead, methodZoneId]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!canRead) return <AccessDeniedCard permission={PERMISSIONS.SHIPPING_READ} />;

  async function addZone(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/shipping", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "zone",
        data: { name: zoneName, code: zoneCode, isActive: true },
      }),
    });
    const json = await res.json();
    if (res.ok && json.success) {
      notify("Delivery zone created");
      setZoneName("");
      setZoneCode("");
      await load();
    } else {
      notify(json.error?.message || "Failed to create zone", "error");
    }
  }

  async function addMethod(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/shipping", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "method",
        data: {
          shippingZoneId: methodZoneId,
          name: methodName,
          code: methodCode,
          fee: Number(fee),
          freeShippingMin: freeMin ? Number(freeMin) : null,
          estimatedDays: eta || null,
          isActive: true,
        },
      }),
    });
    const json = await res.json();
    if (res.ok && json.success) {
      notify("Shipping method added");
      setMethodName("");
      setMethodCode("");
      await load();
    } else {
      notify(json.error?.message || "Failed to create method", "error");
    }
  }

  function openEditMethod(m: ShippingMethodDto) {
    setEditingMethod(m);
    setEditMethodName(m.name);
    setEditMethodCode(m.code);
    setEditMethodFee(String(Number(m.fee)));
    setEditMethodFreeMin(
      m.freeShippingMin !== null && m.freeShippingMin !== undefined
        ? String(Number(m.freeShippingMin))
        : ""
    );
    setEditMethodEta(m.estimatedDays ?? "");
    setEditMethodDefault(m.isDefault);
    setEditMethodActive(m.isActive);
  }

  async function saveMethodEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingMethod) return;
    setSavingMethod(true);
    try {
      const res = await fetch(`/api/admin/shipping/${editingMethod.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "method",
          data: {
            name: editMethodName.trim(),
            code: editMethodCode.trim().toUpperCase(),
            fee: Number(editMethodFee),
            freeShippingMin: editMethodFreeMin.trim()
              ? Number(editMethodFreeMin)
              : null,
            estimatedDays: editMethodEta.trim() || null,
            isDefault: editMethodDefault,
            isActive: editMethodActive,
          },
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        notify(json.error?.message || "Failed to update delivery charge", "error");
        return;
      }
      setEditingMethod(null);
      notify("Shipping method & delivery charge updated");
      await load();
    } finally {
      setSavingMethod(false);
    }
  }

  function openEditZone(z: ShippingZoneDto) {
    setEditingZone(z);
    setEditZoneName(z.name);
    setEditZoneCode(z.code);
    setEditZoneDefault(z.isDefault);
    setEditZoneActive(z.isActive);
  }

  async function saveZoneEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingZone) return;
    setSavingZone(true);
    try {
      const res = await fetch(`/api/admin/shipping/${editingZone.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "zone",
          data: {
            name: editZoneName.trim(),
            code: editZoneCode.trim().toUpperCase(),
            isDefault: editZoneDefault,
            isActive: editZoneActive,
          },
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        notify(json.error?.message || "Failed to update zone", "error");
        return;
      }
      setEditingZone(null);
      notify("Delivery zone updated");
      await load();
    } finally {
      setSavingZone(false);
    }
  }

  async function deleteMethod(id: string) {
    const ok = await confirm({
      title: "Delete Shipping Method",
      message: "Remove this shipping method?",
      confirmLabel: "Delete",
    });
    if (!ok) return;
    const res = await fetch(`/api/admin/shipping/${id}?kind=method`, {
      method: "DELETE",
    });
    if (res.ok) {
      notify("Shipping method deleted");
      await load();
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Shipping Zones &amp; Charges
        </h1>
        <p className="text-xs text-slate-500">
          Configure inside/outside city delivery fees, free shipping thresholds, and ETAs
        </p>
      </div>

      {canWrite && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <form
            onSubmit={addZone}
            className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 text-xs shadow-xs"
          >
            <h2 className="text-sm font-bold text-slate-900">
              Add Delivery Zone
            </h2>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Zone Name *
                </label>
                <input
                  required
                  placeholder="e.g. Chattogram"
                  value={zoneName}
                  onChange={(e) => setZoneName(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-300 px-3"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Zone Code *
                </label>
                <input
                  required
                  placeholder="e.g. CHATTOGRAM"
                  value={zoneCode}
                  onChange={(e) => setZoneCode(e.target.value.toUpperCase())}
                  className="h-9 w-full rounded-lg border border-slate-300 px-3 uppercase"
                />
              </div>
            </div>
            <button
              type="submit"
              className="flex items-center gap-1.5 rounded-lg bg-[#128C7E] px-4 py-2 font-bold text-white transition-colors hover:bg-[#0e7367]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Create Zone</span>
            </button>
          </form>

          <form
            onSubmit={addMethod}
            className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 text-xs shadow-xs"
          >
            <h2 className="text-sm font-bold text-slate-900">
              Add Shipping Method
            </h2>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Delivery Zone *
                </label>
                <select
                  required
                  value={methodZoneId}
                  onChange={(e) => setMethodZoneId(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-300 px-2"
                >
                  {zones.map((z) => (
                    <option key={z.id} value={z.id}>
                      {z.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Method Name *
                </label>
                <input
                  required
                  placeholder="e.g. Same Day Express"
                  value={methodName}
                  onChange={(e) => setMethodName(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-300 px-3"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Method Code *
                </label>
                <input
                  required
                  placeholder="e.g. EXPRESS_DHK"
                  value={methodCode}
                  onChange={(e) => setMethodCode(e.target.value.toUpperCase())}
                  className="h-9 w-full rounded-lg border border-slate-300 px-3 uppercase"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Delivery Fee (৳) *
                </label>
                <input
                  required
                  type="number"
                  min="0"
                  placeholder="80"
                  value={fee}
                  onChange={(e) => setFee(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-300 px-3"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Free Shipping Min (৳)
                </label>
                <input
                  type="number"
                  min="0"
                  placeholder="Optional (e.g. 2000)"
                  value={freeMin}
                  onChange={(e) => setFreeMin(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-300 px-3"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Estimated Delivery
                </label>
                <input
                  placeholder="e.g. 1-2 business days"
                  value={eta}
                  onChange={(e) => setEta(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-300 px-3"
                />
              </div>
            </div>
            <button
              type="submit"
              className="flex items-center gap-1.5 rounded-lg bg-[#F05C4F] px-4 py-2 font-bold text-white transition-colors hover:bg-[#df4d40]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Method</span>
            </button>
          </form>
        </div>
      )}

      <div className="space-y-4">
        {loading ? (
          <div className="rounded-xl border bg-white p-8 text-center text-sm text-slate-500">
            Loading shipping settings...
          </div>
        ) : (
          zones.map((z) => (
            <div
              key={z.id}
              className="rounded-xl border border-slate-200 bg-white p-5 text-xs shadow-xs"
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b pb-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-bold text-slate-900">
                    {z.name}{" "}
                    <span className="ml-1 text-[11px] font-normal text-slate-400">
                      ({z.code})
                    </span>
                  </h3>
                  {z.isDefault && (
                    <span className="rounded-full bg-[#E6F4F1] px-2.5 py-0.5 text-[10px] font-bold text-[#128C7E]">
                      Default Zone
                    </span>
                  )}
                  {!z.isActive && (
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-500">
                      Inactive
                    </span>
                  )}
                </div>

                {canWrite && (
                  <button
                    type="button"
                    onClick={() => openEditZone(z)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-[#128C7E] hover:text-[#128C7E]"
                  >
                    <Edit2 className="h-3 w-3" />
                    <span>Edit Zone</span>
                  </button>
                )}
              </div>

              {z.methods.length === 0 ? (
                <p className="py-2 text-xs text-slate-400">
                  No shipping methods configured for this zone yet.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {z.methods.map((m) => (
                    <div
                      key={m.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-2.5"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-bold text-slate-800">{m.name}</p>
                          {m.isDefault && (
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                              Default
                            </span>
                          )}
                          {!m.isActive && (
                            <span className="rounded bg-red-50 px-1.5 py-0.5 text-[10px] font-semibold text-red-600">
                              Disabled
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          Fee:{" "}
                          <span className="font-bold text-[#F05C4F]">
                            {formatBdt(m.fee)}
                          </span>{" "}
                          • {m.estimatedDays || "Standard"}
                          {m.freeShippingMin
                            ? ` • Free over ${formatBdt(m.freeShippingMin)}`
                            : ""}
                        </p>
                      </div>
                      {canWrite && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditMethod(m)}
                            aria-label={`Edit ${m.name}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:border-[#128C7E] hover:bg-[#E6F4F1]/40 hover:text-[#128C7E]"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                            <span>Edit Charge</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void deleteMethod(m.id)}
                            aria-label={`Delete ${m.name}`}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Edit Shipping Method Modal */}
      {editingMethod && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 p-4">
          <div className="animate-fade-up w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b pb-3">
              <h2 className="text-base font-bold text-slate-900">
                Edit Shipping Method &amp; Charge
              </h2>
              <button
                type="button"
                onClick={() => setEditingMethod(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={saveMethodEdit} className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-slate-700">
                  Method Name *
                </label>
                <input
                  required
                  value={editMethodName}
                  onChange={(e) => setEditMethodName(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-300 px-3"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    Code *
                  </label>
                  <input
                    required
                    value={editMethodCode}
                    onChange={(e) =>
                      setEditMethodCode(e.target.value.toUpperCase())
                    }
                    className="h-9 w-full rounded-lg border border-slate-300 px-3 uppercase"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    Delivery Charge (৳) *
                  </label>
                  <input
                    required
                    type="number"
                    min="0"
                    step="0.01"
                    value={editMethodFee}
                    onChange={(e) => setEditMethodFee(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-300 px-3 font-bold text-[#F05C4F]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    Free Shipping Min (৳)
                  </label>
                  <input
                    type="number"
                    min="0"
                    placeholder="None"
                    value={editMethodFreeMin}
                    onChange={(e) => setEditMethodFreeMin(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-300 px-3"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    Estimated Delivery
                  </label>
                  <input
                    placeholder="e.g. 1-2 business days"
                    value={editMethodEta}
                    onChange={(e) => setEditMethodEta(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-300 px-3"
                  />
                </div>
              </div>

              <div className="flex items-center gap-6 pt-1">
                <label className="flex cursor-pointer items-center gap-2 font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={editMethodActive}
                    onChange={(e) => setEditMethodActive(e.target.checked)}
                    className="accent-[#128C7E]"
                  />
                  <span>Active</span>
                </label>
                <label className="flex cursor-pointer items-center gap-2 font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={editMethodDefault}
                    onChange={(e) => setEditMethodDefault(e.target.checked)}
                    className="accent-[#128C7E]"
                  />
                  <span>Default for Zone</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 border-t pt-3">
                <button
                  type="button"
                  onClick={() => setEditingMethod(null)}
                  className="rounded-lg border px-4 py-2 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingMethod}
                  className="rounded-lg bg-[#128C7E] px-5 py-2 font-bold text-white hover:bg-[#0e7367] disabled:opacity-60"
                >
                  {savingMethod ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Delivery Zone Modal */}
      {editingZone && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 p-4">
          <div className="animate-fade-up w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b pb-3">
              <h2 className="text-base font-bold text-slate-900">
                Edit Delivery Zone
              </h2>
              <button
                type="button"
                onClick={() => setEditingZone(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={saveZoneEdit} className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-slate-700">
                  Zone Name *
                </label>
                <input
                  required
                  value={editZoneName}
                  onChange={(e) => setEditZoneName(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-300 px-3"
                />
              </div>

              <div>
                <label className="mb-1 block font-semibold text-slate-700">
                  Zone Code *
                </label>
                <input
                  required
                  value={editZoneCode}
                  onChange={(e) =>
                    setEditZoneCode(e.target.value.toUpperCase())
                  }
                  className="h-9 w-full rounded-lg border border-slate-300 px-3 uppercase"
                />
              </div>

              <div className="flex items-center gap-6 pt-1">
                <label className="flex cursor-pointer items-center gap-2 font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={editZoneActive}
                    onChange={(e) => setEditZoneActive(e.target.checked)}
                    className="accent-[#128C7E]"
                  />
                  <span>Active</span>
                </label>
                <label className="flex cursor-pointer items-center gap-2 font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={editZoneDefault}
                    onChange={(e) => setEditZoneDefault(e.target.checked)}
                    className="accent-[#128C7E]"
                  />
                  <span>Default Zone</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 border-t pt-3">
                <button
                  type="button"
                  onClick={() => setEditingZone(null)}
                  className="rounded-lg border px-4 py-2 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingZone}
                  className="rounded-lg bg-[#128C7E] px-5 py-2 font-bold text-white hover:bg-[#0e7367] disabled:opacity-60"
                >
                  {savingZone ? "Saving..." : "Save Zone"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
