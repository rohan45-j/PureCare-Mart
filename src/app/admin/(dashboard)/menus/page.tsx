"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Edit2, Plus, Trash2 } from "lucide-react";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { AccessDeniedCard } from "@/components/admin/AccessDeniedCard";
import {
  AdminTablePagination,
  useClientPagination,
} from "@/components/admin/AdminTablePagination";
import { useAdmin } from "@/components/admin/AdminProviders";
import { useLocale } from "@/components/i18n/LocaleProvider";

interface MenuDto {
  id: string;
  location: "HEADER" | "FOOTER_QUICK" | "FOOTER_USEFUL" | "MOBILE_DRAWER";
  label: string;
  href: string;
  parentId: string | null;
  sortOrder: number;
  isActive: boolean;
}

export default function AdminMenusPage() {
  const { hasPermission, notify, confirm } = useAdmin();
  const { locale, t } = useLocale();
  const canRead = hasPermission(PERMISSIONS.CMS_READ);
  const canWrite = hasPermission(PERMISSIONS.CMS_WRITE);

  const [menus, setMenus] = useState<MenuDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [location, setLocation] = useState<MenuDto["location"]>("HEADER");
  const [label, setLabel] = useState("");
  const [href, setHref] = useState("");
  const [sortOrder, setSortOrder] = useState("0");
  const [isActive, setIsActive] = useState(true);
  const {
    page,
    limit,
    total,
    totalPages,
    paginatedItems: visibleMenus,
    setPage,
    setLimit,
  } = useClientPagination(menus, 25);

  const load = useCallback(async () => {
    if (!canRead) return;
    setLoading(true);
    try {
      const res = await fetch("/api/admin/menus", { cache: "no-store" });
      const json = await res.json();
      if (res.ok && json.success) setMenus(json.data ?? []);
    } finally {
      setLoading(false);
    }
  }, [canRead]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!canRead) return <AccessDeniedCard permission={PERMISSIONS.CMS_READ} />;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch(
      editingId ? `/api/admin/menus/${editingId}` : "/api/admin/menus",
      {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          location,
          label,
          href,
          sortOrder: Number(sortOrder),
          isActive,
        }),
      }
    );
    const json = await res.json();
    if (!res.ok || !json.success) {
      notify(json.error?.message || "Failed to save menu item", "error");
      return;
    }
    notify(editingId ? "Menu item updated" : "Menu item created");
    setEditingId(null);
    setLabel("");
    setHref("");
    await load();
  }

  async function handleDelete(m: MenuDto) {
    const ok = await confirm({
      title: "Delete Menu Item",
      message: `Remove "${m.label}" from ${m.location}?`,
      confirmLabel: "Delete",
    });
    if (!ok) return;
    const res = await fetch(`/api/admin/menus/${m.id}`, { method: "DELETE" });
    if (res.ok) {
      notify("Menu item deleted");
      await load();
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          {t("admin.nav.menus")}
        </h1>
        <p className="text-xs text-slate-500">
          {locale === "bn"
            ? "হেডার, ফুটার কুইক/ইউজফুল লিংক এবং মোবাইল মেনু আইটেম কনফিগার করুন"
            : "Configure header, footer quick/useful links, and mobile drawer items"}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[340px_1fr]">
        {canWrite && (
          <form
            onSubmit={handleSubmit}
            className="h-fit space-y-3 rounded-xl border border-slate-200 bg-white p-5 text-xs"
          >
            <h2 className="text-sm font-bold text-slate-900">
              {editingId ? "Edit Menu Link" : "Add Menu Link"}
            </h2>
            <select
              value={location}
              onChange={(e) =>
                setLocation(e.target.value as MenuDto["location"])
              }
              className="h-9 w-full rounded border border-slate-300 px-2"
            >
              <option value="HEADER">HEADER</option>
              <option value="FOOTER_QUICK">FOOTER_QUICK</option>
              <option value="FOOTER_USEFUL">FOOTER_USEFUL</option>
              <option value="MOBILE_DRAWER">MOBILE_DRAWER</option>
            </select>
            <input
              required
              placeholder="Menu Label *"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              className="h-9 w-full rounded border border-slate-300 px-3"
            />
            <input
              required
              placeholder="Destination URL (e.g. /products) *"
              value={href}
              onChange={(e) => setHref(e.target.value)}
              className="h-9 w-full rounded border border-slate-300 px-3"
            />
            <input
              type="number"
              min="0"
              placeholder="Sort Order"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
              className="h-9 w-full rounded border border-slate-300 px-3"
            />
            <label className="flex items-center gap-2 font-semibold">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
              />
              <span>Enabled</span>
            </label>
            <button
              type="submit"
              className="flex w-full items-center justify-center gap-1 rounded-lg bg-[#F05C4F] py-2 font-bold text-white"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{editingId ? "Update Link" : "Add Link"}</span>
            </button>
          </form>
        )}

        <div className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white">
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Loading menus...
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-xs">
              <thead className="border-b bg-slate-50 font-bold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Location</th>
                  <th className="px-4 py-3">Label</th>
                  <th className="px-4 py-3">URL</th>
                  <th className="px-4 py-3">Order</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleMenus.map((m) => (
                  <tr key={m.id}>
                    <td className="px-4 py-3 font-semibold text-slate-500">
                      {m.location}
                    </td>
                    <td className="px-4 py-3 font-bold text-slate-900">
                      {m.label}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{m.href}</td>
                    <td className="px-4 py-3">{m.sortOrder}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 font-bold ${
                          m.isActive
                            ? "bg-emerald-100 text-[#128C7E]"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {m.isActive ? "Enabled" : "Disabled"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {canWrite && (
                        <div className="inline-flex gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(m.id);
                              setLocation(m.location);
                              setLabel(m.label);
                              setHref(m.href);
                              setSortOrder(String(m.sortOrder));
                              setIsActive(m.isActive);
                            }}
                            className="rounded p-1.5 text-slate-600 hover:bg-slate-100"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDelete(m)}
                            className="rounded p-1.5 text-slate-600 hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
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
            itemLabel="menu links"
          />
        </div>
      </div>
    </div>
  );
}
