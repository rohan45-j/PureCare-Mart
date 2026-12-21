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

interface PageDto {
  id: string;
  title: string;
  slug: string;
  contentHtml: string;
  metaTitle: string | null;
  metaDescription: string | null;
  isPublished: boolean;
}

export default function AdminPagesCmsPage() {
  const { hasPermission, notify, confirm } = useAdmin();
  const { locale, t } = useLocale();
  const canRead = hasPermission(PERMISSIONS.CMS_READ);
  const canWrite = hasPermission(PERMISSIONS.CMS_WRITE);

  const [pages, setPages] = useState<PageDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [contentHtml, setContentHtml] = useState("");
  const [isPublished, setIsPublished] = useState(true);
  const {
    page,
    limit,
    total,
    totalPages,
    paginatedItems: visiblePages,
    setPage,
    setLimit,
  } = useClientPagination(pages, 25);

  const load = useCallback(async () => {
    if (!canRead) return;
    setLoading(true);
    try {
      const res = await fetch("/api/admin/pages", { cache: "no-store" });
      const json = await res.json();
      if (res.ok && json.success) setPages(json.data ?? []);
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
      editingId ? `/api/admin/pages/${editingId}` : "/api/admin/pages",
      {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          slug: slug || undefined,
          contentHtml,
          isPublished,
        }),
      }
    );
    const json = await res.json();
    if (!res.ok || !json.success) {
      notify(json.error?.message || "Failed to save page", "error");
      return;
    }
    notify(editingId ? "Page updated" : "Page created");
    setEditingId(null);
    setTitle("");
    setSlug("");
    setContentHtml("");
    await load();
  }

  async function handleDelete(p: PageDto) {
    const ok = await confirm({
      title: "Delete CMS Page",
      message: `Delete "${p.title}" (/${p.slug})?`,
      confirmLabel: "Delete",
    });
    if (!ok) return;
    const res = await fetch(`/api/admin/pages/${p.id}`, { method: "DELETE" });
    if (res.ok) {
      notify("Page deleted");
      await load();
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          {t("admin.nav.pages")}
        </h1>
        <p className="text-xs text-slate-500">
          {locale === "bn"
            ? "About, FAQ, Privacy Policy, Terms & Conditions এবং রিটার্ন পলিসি পেজ পরিচালনা করুন"
            : "Manage About, FAQ, Privacy Policy, Terms & Conditions, Return Policy, and Shipping Policy pages"}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[400px_1fr]">
        {canWrite && (
          <form
            onSubmit={handleSubmit}
            className="h-fit space-y-3 rounded-xl border border-slate-200 bg-white p-5 text-xs"
          >
            <h2 className="text-sm font-bold text-slate-900">
              {editingId ? "Edit CMS Page" : "Create CMS Page"}
            </h2>
            <input
              required
              placeholder="Page Title (e.g. FAQ, Return Policy) *"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="h-9 w-full rounded border border-slate-300 px-3"
            />
            <input
              placeholder="Slug (e.g. faq, return-policy, shipping-policy)"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              className="h-9 w-full rounded border border-slate-300 px-3"
            />
            <textarea
              required
              rows={8}
              placeholder="HTML Content..."
              value={contentHtml}
              onChange={(e) => setContentHtml(e.target.value)}
              className="w-full rounded border border-slate-300 p-3 font-mono text-[11px]"
            />
            <label className="flex items-center gap-2 font-semibold">
              <input
                type="checkbox"
                checked={isPublished}
                onChange={(e) => setIsPublished(e.target.checked)}
              />
              <span>Published</span>
            </label>
            <button
              type="submit"
              className="flex w-full items-center justify-center gap-1 rounded-lg bg-[#128C7E] py-2 font-bold text-white"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{editingId ? "Update Page" : "Publish Page"}</span>
            </button>
          </form>
        )}

        <div className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white">
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Loading pages...
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[480px] text-left text-xs">
              <thead className="border-b bg-slate-50 font-bold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Title</th>
                  <th className="px-4 py-3">Slug</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visiblePages.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-3 font-bold text-slate-900">
                      {p.title}
                    </td>
                    <td className="px-4 py-3 text-slate-500">
                      /pages/{p.slug}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 font-bold ${
                          p.isPublished
                            ? "bg-emerald-100 text-[#128C7E]"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {p.isPublished ? "Published" : "Draft"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {canWrite && (
                        <div className="inline-flex gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(p.id);
                              setTitle(p.title);
                              setSlug(p.slug);
                              setContentHtml(p.contentHtml);
                              setIsPublished(p.isPublished);
                            }}
                            className="rounded p-1.5 text-slate-600 hover:bg-slate-100"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDelete(p)}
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
            itemLabel="pages"
          />
        </div>
      </div>
    </div>
  );
}
