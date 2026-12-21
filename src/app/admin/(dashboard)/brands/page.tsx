"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Edit2, Plus, Trash2 } from "lucide-react";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { AccessDeniedCard } from "@/components/admin/AccessDeniedCard";
import { AdminImageUpload } from "@/components/admin/AdminImageUpload";
import {
  AdminTablePagination,
  useClientPagination,
} from "@/components/admin/AdminTablePagination";
import { useAdmin } from "@/components/admin/AdminProviders";
import { useLocale } from "@/components/i18n/LocaleProvider";

interface BrandDto {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  sortOrder: number;
  isActive: boolean;
  isFeatured: boolean;
  _count: { products: number };
}

export default function AdminBrandsPage() {
  const { hasPermission, notify, confirm } = useAdmin();
  const { locale, t } = useLocale();
  const canRead = hasPermission(PERMISSIONS.BRANDS_READ);
  const canWrite = hasPermission(PERMISSIONS.BRANDS_WRITE);
  const canDelete = hasPermission(PERMISSIONS.BRANDS_DELETE);

  const [brands, setBrands] = useState<BrandDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [sortOrder, setSortOrder] = useState("0");
  const [isFeatured, setIsFeatured] = useState(true);
  const {
    page,
    limit,
    total,
    totalPages,
    paginatedItems: visibleBrands,
    setPage,
    setLimit,
  } = useClientPagination(brands, 25);

  const load = useCallback(async () => {
    if (!canRead) return;
    setLoading(true);
    try {
      const res = await fetch("/api/admin/brands", { cache: "no-store" });
      const json = await res.json();
      if (res.ok && json.success) setBrands(json.data ?? []);
    } finally {
      setLoading(false);
    }
  }, [canRead]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!canRead) return <AccessDeniedCard permission={PERMISSIONS.BRANDS_READ} />;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const url = editingId
      ? `/api/admin/brands/${editingId}`
      : "/api/admin/brands";
    const res = await fetch(url, {
      method: editingId ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        slug: slug || undefined,
        logoUrl: logoUrl || null,
        sortOrder: Number(sortOrder),
        isFeatured,
        isActive: true,
      }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      notify(json.error?.message || "Failed to save brand", "error");
      return;
    }
    notify(editingId ? "Brand updated" : "Brand created");
    setEditingId(null);
    setName("");
    setSlug("");
    setLogoUrl("");
    setSortOrder("0");
    await load();
  }

  async function handleDelete(b: BrandDto) {
    const ok = await confirm({
      title: "Delete Brand",
      message: `Delete brand "${b.name}"?`,
      confirmLabel: "Delete",
    });
    if (!ok) return;
    const res = await fetch(`/api/admin/brands/${b.id}`, { method: "DELETE" });
    const json = await res.json().catch(() => null);
    if (res.ok && json?.success) {
      notify("Brand deleted");
      await load();
    } else {
      notify(json?.error?.message || "Failed to delete brand", "error");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{t("admin.nav.brands")}</h1>
        <p className="text-xs text-slate-500">
          {locale === "bn"
            ? "ব্র্যান্ডের নাম, লোগো ও হোমপেজ প্রদর্শন পরিচালনা করুন"
            : "Manage product manufacturers, brand logos, and homepage brand strip"}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[340px_1fr]">
        {canWrite && (
          <form
            onSubmit={handleSubmit}
            className="h-fit space-y-3.5 rounded-xl border border-slate-200 bg-white p-5 text-xs"
          >
            <h2 className="text-sm font-bold text-slate-900">
              {editingId
                ? locale === "bn" ? "ব্র্যান্ড এডিট" : "Edit Brand"
                : locale === "bn" ? "নতুন ব্র্যান্ড" : "Add Brand"}
            </h2>
            <input
              required
              placeholder="Brand Name *"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-9 w-full rounded border border-slate-300 px-3"
            />
            <input
              placeholder="Slug (optional)"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              className="h-9 w-full rounded border border-slate-300 px-3"
            />
            <AdminImageUpload
              label="Brand Logo Image"
              folder="brands"
              recommendedSize="Recommended: 180 × 60 px (3:1 Horizontal)"
              hint="Displayed inside Shop by Brands cards on the storefront • PNG, SVG, WebP • Max 5 MB"
              value={logoUrl}
              onChange={setLogoUrl}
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
                checked={isFeatured}
                onChange={(e) => setIsFeatured(e.target.checked)}
              />
              <span>Show in Homepage Brand Section</span>
            </label>
            <div className="flex gap-2">
              <button
                type="submit"
                className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-[#128C7E] py-2 font-bold text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{editingId ? "Update" : "Create"}</span>
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(null);
                    setName("");
                    setSlug("");
                    setLogoUrl("");
                  }}
                  className="rounded-lg border px-3 py-2 font-semibold"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        )}

        <div className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white">
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Loading brands...
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-xs">
              <thead className="border-b bg-slate-50 font-bold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Brand</th>
                  <th className="px-4 py-3">Slug</th>
                  <th className="px-4 py-3">Products</th>
                  <th className="px-4 py-3">Featured</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleBrands.map((b) => (
                  <tr key={b.id}>
                    <td className="px-4 py-3 font-bold text-slate-900">
                      {b.name}
                    </td>
                    <td className="px-4 py-3 text-slate-500">/{b.slug}</td>
                    <td className="px-4 py-3">{b._count.products}</td>
                    <td className="px-4 py-3">
                      {b.isFeatured ? "Yes" : "No"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex gap-1">
                        {canWrite && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(b.id);
                              setName(b.name);
                              setSlug(b.slug);
                              setLogoUrl(b.logoUrl ?? "");
                              setSortOrder(String(b.sortOrder));
                              setIsFeatured(b.isFeatured);
                            }}
                            className="rounded p-1.5 text-slate-600 hover:bg-slate-100"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => void handleDelete(b)}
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
            itemLabel="brands"
          />
        </div>
      </div>
    </div>
  );
}
