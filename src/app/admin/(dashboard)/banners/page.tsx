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

interface BannerDto {
  id: string;
  title: string;
  subtitle: string | null;
  desktopImageUrl: string;
  mobileImageUrl: string | null;
  targetUrl: string | null;
  placement: "HERO" | "PROMO";
  sortOrder: number;
  startsAt: string | null;
  endsAt: string | null;
  isActive: boolean;
}

export default function AdminBannersPage() {
  const { hasPermission, notify, confirm } = useAdmin();
  const { locale, t } = useLocale();
  const canRead = hasPermission(PERMISSIONS.CMS_READ);
  const canWrite = hasPermission(PERMISSIONS.CMS_WRITE);

  const [banners, setBanners] = useState<BannerDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [desktopImageUrl, setDesktopImageUrl] = useState("");
  const [mobileImageUrl, setMobileImageUrl] = useState("");
  const [targetUrl, setTargetUrl] = useState("/products");
  const [placement, setPlacement] = useState<"HERO" | "PROMO">("HERO");
  const [sortOrder, setSortOrder] = useState("0");
  const [isActive, setIsActive] = useState(true);
  const {
    page,
    limit,
    total,
    totalPages,
    paginatedItems: visibleBanners,
    setPage,
    setLimit,
  } = useClientPagination(banners, 25);

  const load = useCallback(async () => {
    if (!canRead) return;
    setLoading(true);
    try {
      const res = await fetch("/api/admin/banners", { cache: "no-store" });
      const json = await res.json();
      if (res.ok && json.success) setBanners(json.data ?? []);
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
      editingId ? `/api/admin/banners/${editingId}` : "/api/admin/banners",
      {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          subtitle: subtitle || null,
          desktopImageUrl,
          mobileImageUrl: mobileImageUrl || null,
          targetUrl: targetUrl || null,
          placement,
          sortOrder: Number(sortOrder),
          isActive,
        }),
      }
    );
    const json = await res.json();
    if (!res.ok || !json.success) {
      notify(json.error?.message || "Failed to save banner", "error");
      return;
    }
    notify(editingId ? "Banner updated" : "Banner created");
    setEditingId(null);
    setTitle("");
    setSubtitle("");
    setDesktopImageUrl("");
    setMobileImageUrl("");
    await load();
  }

  async function handleDelete(b: BannerDto) {
    const ok = await confirm({
      title: "Delete Banner",
      message: `Delete banner "${b.title}"?`,
      confirmLabel: "Delete",
    });
    if (!ok) return;
    const res = await fetch(`/api/admin/banners/${b.id}`, { method: "DELETE" });
    if (res.ok) {
      notify("Banner deleted");
      await load();
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{t("admin.nav.banners")}</h1>
        <p className="text-xs text-slate-500">
          {locale === "bn"
            ? "হিরো স্লাইডার ও প্রোমোশনাল ব্যানার (ডেস্কটপ ও মোবাইল) পরিচালনা করুন"
            : "Manage Hero Slider and Promotional Banners with desktop & mobile URLs"}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[360px_1fr]">
        {canWrite && (
          <form
            onSubmit={handleSubmit}
            className="h-fit space-y-3 rounded-xl border border-slate-200 bg-white p-5 text-xs"
          >
            <h2 className="text-sm font-bold text-slate-900">
              {editingId ? "Edit Banner" : "Add Banner"}
            </h2>
            <input
              required
              placeholder="Banner Title *"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="h-9 w-full rounded border border-slate-300 px-3"
            />
            <input
              placeholder="Subtitle / Button Text"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              className="h-9 w-full rounded border border-slate-300 px-3"
            />
            <AdminImageUpload
              label="Desktop Banner Image *"
              folder="banners"
              recommendedSize={
                placement === "PROMO"
                  ? "Actual Slot: 672 × Auto px (Ideal: 640 × 220 or 800 × 280 px)"
                  : "Actual Slot: 1376 × Auto px (Ideal: 1440 × 450 or 1340 × 400 px)"
              }
              hint="100% of your uploaded banner renders cleanly without top/bottom/side cropping • PNG, JPG, WebP, SVG • Max 5 MB"
              value={desktopImageUrl}
              onChange={setDesktopImageUrl}
            />
            <AdminImageUpload
              label="Mobile Banner Image (optional)"
              folder="banners"
              recommendedSize="Actual Slot: Full Width × Auto (Ideal: 720 × 340 px)"
              hint="Shown on phones (<768px) if provided; full image shown uncropped • Max 5 MB"
              value={mobileImageUrl}
              onChange={setMobileImageUrl}
            />
            <input
              placeholder="Destination URL (e.g. /products)"
              value={targetUrl}
              onChange={(e) => setTargetUrl(e.target.value)}
              className="h-9 w-full rounded border border-slate-300 px-3"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={placement}
                onChange={(e) =>
                  setPlacement(e.target.value as "HERO" | "PROMO")
                }
                className="h-9 rounded border border-slate-300 px-2"
              >
                <option value="HERO">HERO Slider</option>
                <option value="PROMO">PROMO Strip</option>
              </select>
              <input
                type="number"
                min="0"
                placeholder="Sort Order"
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
                className="h-9 rounded border border-slate-300 px-3"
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
              <span>{editingId ? "Update Banner" : "Create Banner"}</span>
            </button>
          </form>
        )}

        <div className="space-y-3">
          {loading ? (
            <div className="rounded-xl border bg-white p-8 text-center text-sm text-slate-500">
              Loading banners...
            </div>
          ) : banners.length === 0 ? (
            <div className="rounded-xl border bg-white p-8 text-center text-sm text-slate-500">
              No banners configured yet.
            </div>
          ) : (
            visibleBanners.map((b) => (
              <div
                key={b.id}
                className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center"
              >
                <div className="flex items-center gap-4">
                  <img
                    src={b.desktopImageUrl}
                    alt={b.title}
                    className="h-16 w-28 rounded border object-cover"
                  />
                  <div className="text-xs">
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold">
                      {b.placement} • Order {b.sortOrder}
                    </span>
                    <p className="mt-1 font-bold text-slate-900">{b.title}</p>
                    <p className="text-slate-500">{b.targetUrl || "/"}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      b.isActive
                        ? "bg-emerald-100 text-[#128C7E]"
                        : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {b.isActive ? "Active" : "Disabled"}
                  </span>
                  {canWrite && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(b.id);
                          setTitle(b.title);
                          setSubtitle(b.subtitle ?? "");
                          setDesktopImageUrl(b.desktopImageUrl);
                          setMobileImageUrl(b.mobileImageUrl ?? "");
                          setTargetUrl(b.targetUrl ?? "");
                          setPlacement(b.placement);
                          setSortOrder(String(b.sortOrder));
                          setIsActive(b.isActive);
                        }}
                        className="rounded p-1.5 text-slate-600 hover:bg-slate-100"
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(b)}
                        className="rounded p-1.5 text-slate-600 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))
          )}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <AdminTablePagination
              page={page}
              limit={limit}
              total={total}
              totalPages={totalPages}
              onPageChange={setPage}
              onLimitChange={setLimit}
              itemLabel="banners"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
