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
import { SearchableSelect } from "@/components/admin/SearchableSelect";
import { useAdmin } from "@/components/admin/AdminProviders";
import { useLocale } from "@/components/i18n/LocaleProvider";

interface CategoryDto {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
  iconUrl: string | null;
  description: string | null;
  sortOrder: number;
  isActive: boolean;
  isFeatured: boolean;
  parent: { id: string; name: string } | null;
  _count: { products: number; children: number };
}

export default function AdminCategoriesPage() {
  const { hasPermission, notify, confirm } = useAdmin();
  const { locale, t } = useLocale();
  const canRead = hasPermission(PERMISSIONS.CATEGORIES_READ);
  const canWrite = hasPermission(PERMISSIONS.CATEGORIES_WRITE);
  const canDelete = hasPermission(PERMISSIONS.CATEGORIES_DELETE);

  const [items, setItems] = useState<CategoryDto[]>([]);
  const [loading, setLoading] = useState(true);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [parentId, setParentId] = useState("");
  const [iconUrl, setIconUrl] = useState("");
  const [sortOrder, setSortOrder] = useState("0");
  const [isActive, setIsActive] = useState(true);
  const [isFeatured, setIsFeatured] = useState(true);
  const {
    page,
    limit,
    total,
    totalPages,
    paginatedItems: visibleCategories,
    setPage,
    setLimit,
  } = useClientPagination(items, 25);

  const load = useCallback(async () => {
    if (!canRead) return;
    setLoading(true);
    try {
      const res = await fetch("/api/admin/categories", { cache: "no-store" });
      const json = await res.json();
      if (res.ok && json.success) setItems(json.data ?? []);
    } finally {
      setLoading(false);
    }
  }, [canRead]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!canRead) {
    return <AccessDeniedCard permission={PERMISSIONS.CATEGORIES_READ} />;
  }

  function startEdit(c: CategoryDto) {
    setEditingId(c.id);
    setName(c.name);
    setSlug(c.slug);
    setParentId(c.parentId ?? "");
    setIconUrl(c.iconUrl ?? "");
    setSortOrder(String(c.sortOrder));
    setIsActive(c.isActive);
    setIsFeatured(c.isFeatured);
  }

  function resetForm() {
    setEditingId(null);
    setName("");
    setSlug("");
    setParentId("");
    setIconUrl("");
    setSortOrder("0");
    setIsActive(true);
    setIsFeatured(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const url = editingId
      ? `/api/admin/categories/${editingId}`
      : "/api/admin/categories";
    const res = await fetch(url, {
      method: editingId ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        slug: slug || undefined,
        parentId: parentId || null,
        iconUrl: iconUrl || null,
        sortOrder: Number(sortOrder),
        isActive,
        isFeatured,
      }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      notify(json.error?.message || "Failed to save category", "error");
      return;
    }
    notify(editingId ? "Category updated" : "Category created");
    resetForm();
    await load();
  }

  async function handleDelete(c: CategoryDto) {
    const ok = await confirm({
      title: "Delete Category",
      message: `Delete "${c.name}"? Categories with assigned products cannot be deleted.`,
      confirmLabel: "Delete",
    });
    if (!ok) return;
    const res = await fetch(`/api/admin/categories/${c.id}`, {
      method: "DELETE",
    });
    const json = await res.json();
    if (res.ok && json.success) {
      notify("Category deleted");
      await load();
    } else {
      notify(json.error?.message || "Failed to delete category", "error");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{t("admin.nav.categories")}</h1>
        <p className="text-xs text-slate-500">
          {locale === "bn"
            ? "মূল ক্যাটাগরি, সাব-ক্যাটাগরি, আইকন ও ক্রম পরিচালনা করুন"
            : "Manage parent categories, subcategories, icons, ordering, and visibility"}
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
                ? locale === "bn" ? "ক্যাটাগরি এডিট" : "Edit Category"
                : locale === "bn" ? "নতুন ক্যাটাগরি" : "Add Category"}
            </h2>
            <input
              required
              placeholder="Category Name *"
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
            <div>
              <label className="mb-1 block font-semibold text-slate-700">
                Parent Category
              </label>
              <SearchableSelect
                value={parentId}
                onChange={setParentId}
                options={items
                  .filter((c) => !c.parentId && c.id !== editingId)
                  .map((c) => ({
                    value: c.id,
                    label: `Parent: ${c.name}`,
                  }))}
                placeholder="Top-Level Category"
                emptyLabel="Top-Level Category"
                searchPlaceholder="Search parent category..."
              />
            </div>
            <AdminImageUpload
              label="Category Icon / Image"
              folder="categories"
              recommendedSize="Recommended: 120 × 120 px – 256 × 256 px (1:1 Square)"
              hint="Shown in the homepage Categories carousel & header dropdown • PNG, SVG, WebP • Max 5 MB"
              value={iconUrl}
              onChange={setIconUrl}
            />
            <input
              type="number"
              min="0"
              placeholder="Sort Order"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
              className="h-9 w-full rounded border border-slate-300 px-3"
            />
            <div className="flex gap-4">
              <label className="flex items-center gap-1.5 font-semibold">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                />
                <span>Visible</span>
              </label>
              <label className="flex items-center gap-1.5 font-semibold">
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) => setIsFeatured(e.target.checked)}
                />
                <span>Featured</span>
              </label>
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-[#F05C4F] py-2 font-bold text-white hover:bg-[#df4d40]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{editingId ? "Update" : "Create"}</span>
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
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
              Loading categories...
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-xs">
                <thead className="border-b bg-slate-50 font-bold text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Parent</th>
                    <th className="px-4 py-3">Products</th>
                    <th className="px-4 py-3">Order</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleCategories.map((c) => (
                    <tr key={c.id}>
                      <td className="px-4 py-3 font-bold text-slate-900">
                        {c.parent ? `↳ ${c.name}` : c.name}
                        <p className="font-normal text-[11px] text-slate-400">
                          /{c.slug}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {c.parent?.name || "—"}
                      </td>
                      <td className="px-4 py-3">{c._count.products}</td>
                      <td className="px-4 py-3">{c.sortOrder}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2 py-0.5 font-bold ${
                            c.isActive
                              ? "bg-emerald-100 text-[#128C7E]"
                              : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {c.isActive ? "Active" : "Hidden"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex gap-1">
                          {canWrite && (
                            <button
                              type="button"
                              onClick={() => startEdit(c)}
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
            itemLabel="categories"
          />
        </div>
      </div>
    </div>
  );
}
