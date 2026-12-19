"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Edit2, Plus, Save, Scale, Trash2, Truck, X } from "lucide-react";
import { PERMISSIONS } from "@/lib/constants/permissions";
import {
  calculateWeightShippingFee,
  formatWeight,
} from "@/lib/shipping/weight-and-location";
import { formatBdt } from "@/lib/utils/format";
import { AccessDeniedCard } from "@/components/admin/AccessDeniedCard";
import {
  AdminTablePagination,
  useClientPagination,
} from "@/components/admin/AdminTablePagination";
import { useAdmin } from "@/components/admin/AdminProviders";

interface ShippingMethodDto {
  id: string;
  shippingZoneId: string;
  name: string;
  code: string;
  fee: string | number;
  baseWeightGrams: number;
  weightStepGrams: number;
  extraWeightFee: string | number;
  maxWeightGrams: number | null;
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

interface QuickZoneConfigForm {
  methodId: string;
  zoneName: string;
  methodName: string;
  fee: string;
  baseWeightKg: string;
  weightStepKg: string;
  extraWeightFee: string;
  maxWeightKg: string;
  freeShippingMin: string;
  estimatedDays: string;
}

function toQuickConfigForm(
  zone: ShippingZoneDto | undefined
): QuickZoneConfigForm | null {
  if (!zone) return null;
  const method =
    zone.methods.find((m) => m.isDefault && m.isActive) ??
    zone.methods.find((m) => m.isActive) ??
    zone.methods[0];
  if (!method) return null;
  return {
    methodId: method.id,
    zoneName: zone.name,
    methodName: method.name,
    fee: String(Number(method.fee)),
    baseWeightKg: String(Number(((method.baseWeightGrams ?? 1000) / 1000).toFixed(3))),
    weightStepKg: String(Number(((method.weightStepGrams ?? 1000) / 1000).toFixed(3))),
    extraWeightFee: String(Number(method.extraWeightFee ?? 0)),
    maxWeightKg:
      method.maxWeightGrams != null
        ? String(Number((method.maxWeightGrams / 1000).toFixed(3)))
        : "",
    freeShippingMin:
      method.freeShippingMin != null
        ? String(Number(method.freeShippingMin))
        : "",
    estimatedDays: method.estimatedDays ?? "",
  };
}

function QuickWeightRateCard({
  title,
  badge,
  accentClass,
  form,
  canWrite,
  saving,
  onChange,
  onSave,
}: {
  title: string;
  badge: string;
  accentClass: string;
  form: QuickZoneConfigForm;
  canWrite: boolean;
  saving: boolean;
  onChange: (next: QuickZoneConfigForm) => void;
  onSave: (e: React.FormEvent) => void;
}) {
  const baseFee = Number(form.fee) || 0;
  const baseWeightGrams = Math.max(0, Math.round((Number(form.baseWeightKg) || 0) * 1000));
  const weightStepGrams = Math.max(1, Math.round((Number(form.weightStepKg) || 1) * 1000));
  const extraWeightFee = Math.max(0, Number(form.extraWeightFee) || 0);
  const maxWeightGrams = form.maxWeightKg.trim()
    ? Math.max(1, Math.round(Number(form.maxWeightKg) * 1000))
    : null;

  const sampleWeights = [
    baseWeightGrams,
    baseWeightGrams + Math.round(weightStepGrams * 0.5),
    baseWeightGrams + weightStepGrams * 2,
  ];

  return (
    <form
      onSubmit={onSave}
      className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 text-xs shadow-xs"
    >
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2.5">
          <span
            className={`grid h-9 w-9 place-items-center rounded-xl text-white ${accentClass}`}
          >
            <Truck className="h-4 w-4" />
          </span>
          <div>
            <h3 className="text-sm font-bold text-slate-900">{title}</h3>
            <p className="text-[11px] text-slate-500">
              {form.zoneName} • {form.methodName}
            </p>
          </div>
        </div>
        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-600">
          {badge}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div>
          <label className="mb-1 block text-[11px] font-semibold text-slate-700">
            Base Charge (৳) *
          </label>
          <input
            required
            type="number"
            min="0"
            step="0.01"
            disabled={!canWrite}
            value={form.fee}
            onChange={(e) => onChange({ ...form, fee: e.target.value })}
            className="h-9 w-full rounded-lg border border-slate-300 px-3 font-bold text-[#F05C4F]"
          />
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-semibold text-slate-700">
            Min / Base Weight (kg) *
          </label>
          <input
            required
            type="number"
            min="0"
            step="0.1"
            disabled={!canWrite}
            value={form.baseWeightKg}
            onChange={(e) => onChange({ ...form, baseWeightKg: e.target.value })}
            className="h-9 w-full rounded-lg border border-slate-300 px-3"
          />
          <span className="mt-0.5 block text-[10px] text-slate-400">
            Up to {formatWeight(baseWeightGrams)} in base fee
          </span>
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-semibold text-slate-700">
            Per Weight Step (kg) *
          </label>
          <input
            required
            type="number"
            min="0.1"
            step="0.1"
            disabled={!canWrite}
            value={form.weightStepKg}
            onChange={(e) => onChange({ ...form, weightStepKg: e.target.value })}
            className="h-9 w-full rounded-lg border border-slate-300 px-3"
          />
          <span className="mt-0.5 block text-[10px] text-slate-400">
            Step: {formatWeight(weightStepGrams)}
          </span>
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-semibold text-slate-700">
            Rate Per Extra Weight (৳) *
          </label>
          <input
            required
            type="number"
            min="0"
            step="0.01"
            disabled={!canWrite}
            value={form.extraWeightFee}
            onChange={(e) => onChange({ ...form, extraWeightFee: e.target.value })}
            className="h-9 w-full rounded-lg border border-slate-300 px-3 font-bold text-[#128C7E]"
          />
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-semibold text-slate-700">
            Max Allowed Weight (kg)
          </label>
          <input
            type="number"
            min="0.1"
            step="0.1"
            placeholder="Unlimited"
            disabled={!canWrite}
            value={form.maxWeightKg}
            onChange={(e) => onChange({ ...form, maxWeightKg: e.target.value })}
            className="h-9 w-full rounded-lg border border-slate-300 px-3"
          />
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-semibold text-slate-700">
            Free Shipping Min (৳)
          </label>
          <input
            type="number"
            min="1"
            placeholder="None"
            disabled={!canWrite}
            value={form.freeShippingMin}
            onChange={(e) =>
              onChange({ ...form, freeShippingMin: e.target.value })
            }
            className="h-9 w-full rounded-lg border border-slate-300 px-3"
          />
        </div>
      </div>

      <div className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-[11px] text-slate-600">
        <span className="font-bold text-slate-700">Live Rate Preview: </span>
        {sampleWeights.map((wg, idx) => {
          const calc = calculateWeightShippingFee({
            baseFee,
            freeShippingMin: null,
            netOrderAmount: 0,
            totalWeightGrams: wg,
            baseWeightGrams,
            weightStepGrams,
            extraWeightFee,
            maxWeightGrams,
          });
          return (
            <span key={idx}>
              {idx > 0 && " • "}
              {formatWeight(wg)}:{" "}
              <b className="text-slate-900">
                {calc.exceededMaxWeight ? "Over max" : formatBdt(calc.shippingFee)}
              </b>
            </span>
          );
        })}
      </div>

      {canWrite && (
        <div className="flex items-center justify-between gap-2 pt-1">
          <input
            type="text"
            placeholder="Estimated delivery (e.g. 1-2 business days)"
            value={form.estimatedDays}
            onChange={(e) => onChange({ ...form, estimatedDays: e.target.value })}
            className="h-9 flex-1 rounded-lg border border-slate-200 px-3 text-[11px]"
          />
          <button
            type="submit"
            disabled={saving}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-[#128C7E] px-4 font-bold text-white transition-colors hover:bg-[#0e7367] disabled:opacity-60"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{saving ? "Saving..." : "Save Config"}</span>
          </button>
        </div>
      )}
    </form>
  );
}

export default function AdminShippingPage() {
  const { hasPermission, notify, confirm } = useAdmin();
  const canRead = hasPermission(PERMISSIONS.SHIPPING_READ);
  const canWrite = hasPermission(PERMISSIONS.SHIPPING_WRITE);

  const [zones, setZones] = useState<ShippingZoneDto[]>([]);
  const [loading, setLoading] = useState(true);

  // Quick Inside / Outside Dhaka weight config forms
  const [insideForm, setInsideForm] = useState<QuickZoneConfigForm | null>(null);
  const [outsideForm, setOutsideForm] = useState<QuickZoneConfigForm | null>(null);
  const [savingInside, setSavingInside] = useState(false);
  const [savingOutside, setSavingOutside] = useState(false);

  const [zoneName, setZoneName] = useState("");
  const [zoneCode, setZoneCode] = useState("");

  const [methodZoneId, setMethodZoneId] = useState("");
  const [methodName, setMethodName] = useState("");
  const [methodCode, setMethodCode] = useState("");
  const [fee, setFee] = useState("80");
  const [baseWeightKg, setBaseWeightKg] = useState("1");
  const [weightStepKg, setWeightStepKg] = useState("1");
  const [extraWeightFee, setExtraWeightFee] = useState("20");
  const [maxWeightKg, setMaxWeightKg] = useState("");
  const [freeMin, setFreeMin] = useState("");
  const [eta, setEta] = useState("1-2 business days");

  // Edit Method Modal State
  const [editingMethod, setEditingMethod] = useState<ShippingMethodDto | null>(null);
  const [editMethodName, setEditMethodName] = useState("");
  const [editMethodCode, setEditMethodCode] = useState("");
  const [editMethodFee, setEditMethodFee] = useState("");
  const [editMethodBaseWeightKg, setEditMethodBaseWeightKg] = useState("1");
  const [editMethodStepKg, setEditMethodStepKg] = useState("1");
  const [editMethodExtraFee, setEditMethodExtraFee] = useState("0");
  const [editMethodMaxWeightKg, setEditMethodMaxWeightKg] = useState("");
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
        const list: ShippingZoneDto[] = json.data ?? [];
        setZones(list);
        if (!methodZoneId && list[0]) setMethodZoneId(list[0].id);

        const insideZone = list.find((z) => z.code === "INSIDE_DHAKA");
        const outsideZone = list.find((z) => z.code === "OUTSIDE_DHAKA");
        setInsideForm(toQuickConfigForm(insideZone));
        setOutsideForm(toQuickConfigForm(outsideZone));
      }
    } finally {
      setLoading(false);
    }
  }, [canRead, methodZoneId]);

  useEffect(() => {
    void load();
  }, [load]);

  const hasQuickConfigs = useMemo(
    () => Boolean(insideForm || outsideForm),
    [insideForm, outsideForm]
  );

  const {
    page: zonesPage,
    limit: zonesLimit,
    total: zonesTotal,
    totalPages: zonesTotalPages,
    paginatedItems: visibleZones,
    setPage: setZonesPage,
    setLimit: setZonesLimit,
  } = useClientPagination(zones, 25);

  if (!canRead) return <AccessDeniedCard permission={PERMISSIONS.SHIPPING_READ} />;

  async function saveQuickConfig(
    form: QuickZoneConfigForm | null,
    setBusy: (b: boolean) => void,
    label: string
  ) {
    if (!form) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/shipping/${form.methodId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "method",
          data: {
            fee: Number(form.fee),
            baseWeightGrams: Math.max(
              0,
              Math.round((Number(form.baseWeightKg) || 0) * 1000)
            ),
            weightStepGrams: Math.max(
              1,
              Math.round((Number(form.weightStepKg) || 1) * 1000)
            ),
            extraWeightFee: Math.max(0, Number(form.extraWeightFee) || 0),
            maxWeightGrams: form.maxWeightKg.trim()
              ? Math.max(1, Math.round(Number(form.maxWeightKg) * 1000))
              : null,
            freeShippingMin: form.freeShippingMin.trim()
              ? Number(form.freeShippingMin)
              : null,
            estimatedDays: form.estimatedDays.trim() || null,
          },
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        notify(json.error?.message || `Failed to save ${label} config`, "error");
        return;
      }
      notify(`${label} weight & delivery rate configuration saved`);
      await load();
    } finally {
      setBusy(false);
    }
  }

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
          baseWeightGrams: Math.max(
            0,
            Math.round((Number(baseWeightKg) || 0) * 1000)
          ),
          weightStepGrams: Math.max(
            1,
            Math.round((Number(weightStepKg) || 1) * 1000)
          ),
          extraWeightFee: Math.max(0, Number(extraWeightFee) || 0),
          maxWeightGrams: maxWeightKg.trim()
            ? Math.max(1, Math.round(Number(maxWeightKg) * 1000))
            : null,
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
    setEditMethodBaseWeightKg(
      String(Number(((m.baseWeightGrams ?? 1000) / 1000).toFixed(3)))
    );
    setEditMethodStepKg(
      String(Number(((m.weightStepGrams ?? 1000) / 1000).toFixed(3)))
    );
    setEditMethodExtraFee(String(Number(m.extraWeightFee ?? 0)));
    setEditMethodMaxWeightKg(
      m.maxWeightGrams != null
        ? String(Number((m.maxWeightGrams / 1000).toFixed(3)))
        : ""
    );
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
            baseWeightGrams: Math.max(
              0,
              Math.round((Number(editMethodBaseWeightKg) || 0) * 1000)
            ),
            weightStepGrams: Math.max(
              1,
              Math.round((Number(editMethodStepKg) || 1) * 1000)
            ),
            extraWeightFee: Math.max(0, Number(editMethodExtraFee) || 0),
            maxWeightGrams: editMethodMaxWeightKg.trim()
              ? Math.max(1, Math.round(Number(editMethodMaxWeightKg) * 1000))
              : null,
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
          Shipping Zones &amp; Weight-Based Delivery Rates
        </h1>
        <p className="text-xs text-slate-500">
          Configure Inside Dhaka &amp; Outside Dhaka base charges, minimum included weight, per-weight surcharge rates, and free shipping thresholds
        </p>
      </div>

      {/* Standard Weight-Based Rate Configuration for Inside & Outside Dhaka */}
      {hasQuickConfigs && (
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <Scale className="h-4 w-4 text-[#128C7E]" />
            <h2 className="text-sm font-bold text-slate-900">
              Standard Weight-Based Delivery Configuration (Inside Dhaka &amp; Outside Dhaka)
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            {insideForm && (
              <QuickWeightRateCard
                title="Inside Dhaka Delivery Rates"
                badge="INSIDE_DHAKA"
                accentClass="bg-[#128C7E]"
                form={insideForm}
                canWrite={canWrite}
                saving={savingInside}
                onChange={setInsideForm}
                onSave={(e) => {
                  e.preventDefault();
                  void saveQuickConfig(insideForm, setSavingInside, "Inside Dhaka");
                }}
              />
            )}
            {outsideForm && (
              <QuickWeightRateCard
                title="Outside Dhaka Delivery Rates"
                badge="OUTSIDE_DHAKA"
                accentClass="bg-[#F05C4F]"
                form={outsideForm}
                canWrite={canWrite}
                saving={savingOutside}
                onChange={setOutsideForm}
                onSave={(e) => {
                  e.preventDefault();
                  void saveQuickConfig(
                    outsideForm,
                    setSavingOutside,
                    "Outside Dhaka"
                  );
                }}
              />
            )}
          </div>
        </section>
      )}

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
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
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
                  Base Fee (৳) *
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
                  Min Weight (kg) *
                </label>
                <input
                  required
                  type="number"
                  min="0"
                  step="0.1"
                  value={baseWeightKg}
                  onChange={(e) => setBaseWeightKg(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-300 px-3"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Weight Step (kg) *
                </label>
                <input
                  required
                  type="number"
                  min="0.1"
                  step="0.1"
                  value={weightStepKg}
                  onChange={(e) => setWeightStepKg(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-300 px-3"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Extra Weight Rate (৳)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={extraWeightFee}
                  onChange={(e) => setExtraWeightFee(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-300 px-3"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Max Weight (kg)
                </label>
                <input
                  type="number"
                  min="0.1"
                  step="0.1"
                  placeholder="Unlimited"
                  value={maxWeightKg}
                  onChange={(e) => setMaxWeightKg(e.target.value)}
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
              <div className="sm:col-span-3">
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
          visibleZones.map((z) => (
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
                          Base Fee:{" "}
                          <span className="font-bold text-[#F05C4F]">
                            {formatBdt(m.fee)}
                          </span>{" "}
                          (up to {formatWeight(m.baseWeightGrams ?? 1000)})
                          {Number(m.extraWeightFee ?? 0) > 0 && (
                            <>
                              {" "}
                              •{" "}
                              <span className="font-semibold text-[#128C7E]">
                                +{formatBdt(m.extraWeightFee)} per{" "}
                                {formatWeight(m.weightStepGrams ?? 1000)}
                              </span>
                            </>
                          )}
                          {m.maxWeightGrams != null && (
                            <> • Max {formatWeight(m.maxWeightGrams)}</>
                          )}{" "}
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

        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <AdminTablePagination
            page={zonesPage}
            limit={zonesLimit}
            total={zonesTotal}
            totalPages={zonesTotalPages}
            onPageChange={setZonesPage}
            onLimitChange={setZonesLimit}
            itemLabel="zones"
          />
        </div>
      </div>

      {/* Edit Shipping Method Modal */}
      {editingMethod && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 p-4">
          <div className="animate-fade-up w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b pb-3">
              <h2 className="text-base font-bold text-slate-900">
                Edit Shipping Method &amp; Weight Rates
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
                    Base Delivery Charge (৳) *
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

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    Min Weight (kg) *
                  </label>
                  <input
                    required
                    type="number"
                    min="0"
                    step="0.1"
                    value={editMethodBaseWeightKg}
                    onChange={(e) => setEditMethodBaseWeightKg(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-300 px-3"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    Step (kg) *
                  </label>
                  <input
                    required
                    type="number"
                    min="0.1"
                    step="0.1"
                    value={editMethodStepKg}
                    onChange={(e) => setEditMethodStepKg(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-300 px-3"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    Per Step Rate (৳)
                  </label>
                  <input
                    required
                    type="number"
                    min="0"
                    step="0.01"
                    value={editMethodExtraFee}
                    onChange={(e) => setEditMethodExtraFee(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-300 px-3 font-bold text-[#128C7E]"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    Max Weight (kg)
                  </label>
                  <input
                    type="number"
                    min="0.1"
                    step="0.1"
                    placeholder="Unlimited"
                    value={editMethodMaxWeightKg}
                    onChange={(e) => setEditMethodMaxWeightKg(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-300 px-3"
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
