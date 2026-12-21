"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Clock,
  Edit2,
  PackageSearch,
  Plus,
  Save,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { AccessDeniedCard } from "@/components/admin/AccessDeniedCard";
import {
  AdminTablePagination,
  useClientPagination,
} from "@/components/admin/AdminTablePagination";
import { useAdmin } from "@/components/admin/AdminProviders";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { formatBdt } from "@/lib/utils/format";

interface PickerProductDto {
  id: string;
  title: string;
  baseSalePrice?: string | number;
  category?: { id?: string; name: string } | null;
  images?: Array<{ url: string }>;
}

interface SectionDto {
  id: string;
  title: string;
  slug: string;
  subtitle: string | null;
  hasCountdown: boolean;
  countdownEndsAt: string | null;
  sortOrder: number;
  maxItems: number;
  isActive: boolean;
  products: Array<{ product: PickerProductDto }>;
}

function toLocalDateTimeInput(value: string | Date): string {
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

interface HomepageLayoutCfg {
  showHero: boolean;
  showCategories: boolean;
  categoriesTitle: string;
  showPromoBanners: boolean;
  showCouponStrip: boolean;
  showFeaturedProducts: boolean;
  featuredProductsTitle: string;
  showBrands: boolean;
  brandsTitle: string;
  showPromoContent: boolean;
  blockOrder: string[];
  promoHighlights: Array<{ title: string; subtitle: string }>;
}

const DEFAULT_CFG: HomepageLayoutCfg = {
  showHero: true,
  showCategories: true,
  categoriesTitle: "Categories",
  showPromoBanners: true,
  showCouponStrip: true,
  showFeaturedProducts: true,
  featuredProductsTitle: "Featured Products",
  showBrands: true,
  brandsTitle: "Shop by Brands",
  showPromoContent: true,
  blockOrder: [
    "hero",
    "categories",
    "sections",
    "coupons",
    "promoBanners",
    "featuredProducts",
    "brands",
    "promoContent",
  ],
  promoHighlights: [],
};

export default function AdminHomepagePage() {
  const { hasPermission, notify, confirm } = useAdmin();
  const { locale, t } = useLocale();
  const canRead = hasPermission(PERMISSIONS.CMS_READ);
  const canWrite = hasPermission(PERMISSIONS.CMS_WRITE);
  const canSettingsWrite = hasPermission(PERMISSIONS.SETTINGS_WRITE);

  const [sections, setSections] = useState<SectionDto[]>([]);
  const [categories, setCategories] = useState<Array<{ id: string; name: string }>>([]);
  const [pickerProducts, setPickerProducts] = useState<PickerProductDto[]>([]);
  const [pickerLoading, setPickerLoading] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerTab, setPickerTab] = useState<"all" | "selected">("all");
  const [pickerQuery, setPickerQuery] = useState("");
  const [pickerCatId, setPickerCatId] = useState("");
  const [pickerPage, setPickerPage] = useState(1);
  const [pickerTotalPages, setPickerTotalPages] = useState(1);
  const [pickerTotalCount, setPickerTotalCount] = useState(0);

  const [cfg, setCfg] = useState<HomepageLayoutCfg>(DEFAULT_CFG);
  const [loading, setLoading] = useState(true);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [hasCountdown, setHasCountdown] = useState(false);
  const [countdownEndsAt, setCountdownEndsAt] = useState("");
  const [sortOrder, setSortOrder] = useState("0");
  const [maxItems, setMaxItems] = useState("10");
  const [isActive, setIsActive] = useState(true);
  const [selectedProducts, setSelectedProducts] = useState<PickerProductDto[]>([]);

  const {
    page: sectionsPage,
    limit: sectionsLimit,
    total: sectionsTotal,
    totalPages: sectionsTotalPages,
    paginatedItems: visibleSections,
    setPage: setSectionsPage,
    setLimit: setSectionsLimit,
  } = useClientPagination(sections, 25);

  const selectedProductIds = selectedProducts.map((p) => p.id);

  const load = useCallback(async () => {
    if (!canRead) return;
    setLoading(true);
    try {
      const [secRes, catRes, setRes] = await Promise.all([
        fetch("/api/admin/homepage-sections", { cache: "no-store" }),
        fetch("/api/admin/categories", { cache: "no-store" }).catch(() => null),
        fetch("/api/admin/settings", { cache: "no-store" }).catch(() => null),
      ]);

      const secJson = await secRes.json();
      if (secRes.ok && secJson.success) setSections(secJson.data ?? []);

      if (catRes && catRes.ok) {
        const catJson = await catRes.json();
        setCategories(catJson.data ?? []);
      }

      if (setRes && setRes.ok) {
        const setJson = await setRes.json();
        const hc = setJson?.data?.homepageConfig as Partial<HomepageLayoutCfg> | null;
        if (hc) {
          setCfg({ ...DEFAULT_CFG, ...hc });
        }
      }
    } finally {
      setLoading(false);
    }
  }, [canRead]);

  const loadPickerProducts = useCallback(async () => {
    if (!canRead) return;
    setPickerLoading(true);
    try {
      const sp = new URLSearchParams({
        page: String(pickerPage),
        limit: "20",
      });
      if (pickerQuery.trim()) sp.set("q", pickerQuery.trim());
      if (pickerCatId) sp.set("categoryId", pickerCatId);

      const res = await fetch(`/api/admin/products?${sp.toString()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const json = await res.json();
        setPickerProducts(json.data ?? []);
        setPickerTotalPages(json.meta?.totalPages ?? 1);
        setPickerTotalCount(json.meta?.total ?? (json.data?.length ?? 0));
      }
    } finally {
      setPickerLoading(false);
    }
  }, [canRead, pickerPage, pickerQuery, pickerCatId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadPickerProducts();
    }, 180);
    return () => clearTimeout(timer);
  }, [loadPickerProducts]);

  if (!canRead) return <AccessDeniedCard permission={PERMISSIONS.CMS_READ} />;

  async function saveLayoutConfig() {
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ homepageConfig: cfg }),
    });
    const json = await res.json().catch(() => null);
    if (res.ok && json?.success) notify("Homepage layout configuration saved");
    else notify(json?.error?.message || "Failed to save layout config", "error");
  }

  function moveBlock(idx: number, dir: -1 | 1) {
    const next = [...cfg.blockOrder];
    const target = idx + dir;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    setCfg((c) => ({ ...c, blockOrder: next }));
  }

  async function handleSubmitSection(e: React.FormEvent) {
    e.preventDefault();
    const payload = {
      title,
      slug: slug || undefined,
      hasCountdown,
      countdownEndsAt:
        hasCountdown && countdownEndsAt
          ? new Date(countdownEndsAt).toISOString()
          : null,
      sortOrder: Number(sortOrder),
      maxItems: Number(maxItems),
      isActive,
      productIds: selectedProductIds,
    };

    const res = await fetch(
      editingId
        ? `/api/admin/homepage-sections/${editingId}`
        : "/api/admin/homepage-sections",
      {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );
    const json = await res.json();
    if (!res.ok || !json.success) {
      notify(json.error?.message || "Failed to save section", "error");
      return;
    }
    notify(editingId ? "Section updated" : "Section created");
    setEditingId(null);
    setTitle("");
    setSlug("");
    setHasCountdown(false);
    setCountdownEndsAt("");
    setSelectedProducts([]);
    await load();
  }

  function toggleProductSelection(prod: PickerProductDto) {
    setSelectedProducts((prev) =>
      prev.some((p) => p.id === prod.id)
        ? prev.filter((p) => p.id !== prod.id)
        : [...prev, prod]
    );
  }

  async function handleDelete(s: SectionDto) {
    const ok = await confirm({
      title: "Delete Homepage Section",
      message: `Remove "${s.title}" from the homepage?`,
      confirmLabel: "Delete",
    });
    if (!ok) return;
    const res = await fetch(`/api/admin/homepage-sections/${s.id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      notify("Section deleted");
      await load();
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {t("admin.nav.homepage")}
          </h1>
          <p className="text-xs text-slate-500">
            {locale === "bn"
              ? "হোমপেজ ব্লকগুলোর ক্রম পরিবর্তন, প্রদর্শনী নিয়ন্ত্রণ ও প্রোডাক্ট সেকশন পরিচালনা করুন"
              : "Reorder & toggle homepage blocks, edit promotional highlights, and select products for merchandising sections"}
          </p>
        </div>
        <div className="flex gap-2 text-xs font-semibold">
          <Link
            href="/admin/banners"
            className="rounded-lg border bg-white px-3 py-2 hover:border-[#F05C4F]"
          >
            Upload Banners
          </Link>
          <Link
            href="/admin/categories"
            className="rounded-lg border bg-white px-3 py-2 hover:border-[#F05C4F]"
          >
            Featured Categories
          </Link>
          <Link
            href="/admin/coupons"
            className="rounded-lg border bg-white px-3 py-2 hover:border-[#F05C4F]"
          >
            Coupon Campaigns
          </Link>
        </div>
      </div>

      {/* Block Visibility, Titles & Ordering */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 text-xs">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900">
            Homepage Block Visibility &amp; Order
          </h2>
          {canSettingsWrite && (
            <button
              type="button"
              onClick={saveLayoutConfig}
              className="flex items-center gap-1.5 rounded-lg bg-[#128C7E] px-4 py-2 font-bold text-white"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Save Layout</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <p className="font-bold text-slate-700">Block Order (Top → Bottom)</p>
            {cfg.blockOrder.map((blockKey, idx) => (
              <div
                key={blockKey}
                className="flex items-center justify-between rounded-lg border px-3 py-2"
              >
                <span className="font-semibold capitalize">{blockKey}</span>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => moveBlock(idx, -1)}
                    className="rounded border p-1 hover:bg-slate-50"
                  >
                    <ArrowUp className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveBlock(idx, 1)}
                    className="rounded border p-1 hover:bg-slate-50"
                  >
                    <ArrowDown className="h-3 w-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-3">
            <p className="font-bold text-slate-700">Visibility &amp; Titles</p>
            <div className="grid grid-cols-2 gap-2">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={cfg.showHero}
                  onChange={(e) =>
                    setCfg((c) => ({ ...c, showHero: e.target.checked }))
                  }
                />
                <span>Hero Slider</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={cfg.showCategories}
                  onChange={(e) =>
                    setCfg((c) => ({ ...c, showCategories: e.target.checked }))
                  }
                />
                <span>Categories Strip</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={cfg.showCouponStrip}
                  onChange={(e) =>
                    setCfg((c) => ({ ...c, showCouponStrip: e.target.checked }))
                  }
                />
                <span>Coupon Campaign Strip</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={cfg.showPromoBanners}
                  onChange={(e) =>
                    setCfg((c) => ({ ...c, showPromoBanners: e.target.checked }))
                  }
                />
                <span>Promotional Banners</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={cfg.showFeaturedProducts}
                  onChange={(e) =>
                    setCfg((c) => ({
                      ...c,
                      showFeaturedProducts: e.target.checked,
                    }))
                  }
                />
                <span>Featured Products</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={cfg.showBrands}
                  onChange={(e) =>
                    setCfg((c) => ({ ...c, showBrands: e.target.checked }))
                  }
                />
                <span>Brands Section</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={cfg.showPromoContent}
                  onChange={(e) =>
                    setCfg((c) => ({ ...c, showPromoContent: e.target.checked }))
                  }
                />
                <span>Promotional Highlights</span>
              </label>
            </div>

            <input
              placeholder="Categories Heading"
              value={cfg.categoriesTitle}
              onChange={(e) =>
                setCfg((c) => ({ ...c, categoriesTitle: e.target.value }))
              }
              className="h-8 w-full rounded border px-2.5"
            />
            <input
              placeholder="Featured Products Heading"
              value={cfg.featuredProductsTitle}
              onChange={(e) =>
                setCfg((c) => ({ ...c, featuredProductsTitle: e.target.value }))
              }
              className="h-8 w-full rounded border px-2.5"
            />
            <input
              placeholder="Brands Heading"
              value={cfg.brandsTitle}
              onChange={(e) =>
                setCfg((c) => ({ ...c, brandsTitle: e.target.value }))
              }
              className="h-8 w-full rounded border px-2.5"
            />
          </div>
        </div>
      </div>

      {/* Product Merchandising Sections */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[380px_1fr]">
        {canWrite && (
          <form
            onSubmit={handleSubmitSection}
            className="h-fit space-y-3 rounded-xl border border-slate-200 bg-white p-5 text-xs"
          >
            <h2 className="text-sm font-bold text-slate-900">
              {editingId ? "Edit Product Section" : "Create Product Section"}
            </h2>
            <input
              required
              placeholder="Section Title (e.g. Flash Deals) *"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="h-9 w-full rounded border border-slate-300 px-3"
            />
            <input
              placeholder="Slug (optional)"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              className="h-9 w-full rounded border border-slate-300 px-3"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min="0"
                placeholder="Sort Order"
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
                className="h-9 rounded border border-slate-300 px-3"
              />
              <input
                type="number"
                min="1"
                max="30"
                placeholder="Max Items"
                value={maxItems}
                onChange={(e) => setMaxItems(e.target.value)}
                className="h-9 rounded border border-slate-300 px-3"
              />
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-2">
              <label className="flex items-center gap-2 font-semibold text-slate-800">
                <input
                  type="checkbox"
                  checked={hasCountdown}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setHasCountdown(checked);
                    if (checked && !countdownEndsAt) {
                      setCountdownEndsAt(
                        toLocalDateTimeInput(
                          new Date(Date.now() + 1000 * 60 * 60 * 24)
                        )
                      );
                    }
                  }}
                />
                <Clock className="h-3.5 w-3.5 text-[#F05C4F]" />
                <span>Show Countdown Timer</span>
              </label>
              <p className="text-[11px] leading-relaxed text-slate-500">
                Displays a live <strong>Hours : Mins : Sec</strong> offer timer next to this section title on the storefront until the end time below (auto-hides once expired).
              </p>
              {hasCountdown && (
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Countdown End Date &amp; Time *
                  </label>
                  <input
                    type="datetime-local"
                    required={hasCountdown}
                    value={countdownEndsAt}
                    onChange={(e) => setCountdownEndsAt(e.target.value)}
                    className="h-9 w-full rounded border border-slate-300 bg-white px-2"
                  />
                </div>
              )}
            </div>

            <div className="space-y-2 rounded-lg border border-slate-200 p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="font-bold text-slate-800">
                  Selected Products ({selectedProducts.length})
                </p>
                <div className="flex items-center gap-2">
                  {selectedProducts.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedProducts([])}
                      className="text-[11px] font-semibold text-red-600 hover:underline"
                    >
                      Clear
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setPickerTab("all");
                      setPickerOpen(true);
                    }}
                    className="inline-flex items-center gap-1 rounded-md bg-[#128C7E] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#0e7367]"
                  >
                    <PackageSearch className="h-3.5 w-3.5" />
                    <span>Browse &amp; Pick</span>
                  </button>
                </div>
              </div>

              {selectedProducts.length === 0 ? (
                <p className="rounded border border-dashed border-slate-200 bg-slate-50 py-4 text-center text-[11px] text-slate-400">
                  No products selected yet. Click &ldquo;Browse &amp; Pick&rdquo; to search &amp; add products with images.
                </p>
              ) : (
                <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
                  {selectedProducts.map((sp) => (
                    <div
                      key={sp.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white p-1.5"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <img
                          src={
                            sp.images?.[0]?.url ||
                            "/images/product-placeholder.svg"
                          }
                          alt={sp.title}
                          className="h-9 w-9 shrink-0 rounded border border-slate-100 bg-white object-contain p-0.5"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-[11px] font-semibold text-slate-800">
                            {sp.title}
                          </p>
                          {sp.baseSalePrice !== undefined && (
                            <p className="text-[10px] font-bold text-[#128C7E]">
                              {formatBdt(sp.baseSalePrice)}
                            </p>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleProductSelection(sp)}
                        aria-label={`Remove ${sp.title}`}
                        className="shrink-0 rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <label className="flex items-center gap-2 font-semibold">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
              />
              <span>Visible on Homepage</span>
            </label>
            <button
              type="submit"
              className="flex w-full items-center justify-center gap-1 rounded-lg bg-[#F05C4F] py-2 font-bold text-white"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{editingId ? "Update Section" : "Create Section"}</span>
            </button>
          </form>
        )}

        <div className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white">
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Loading sections...
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-left text-xs">
              <thead className="border-b bg-slate-50 font-bold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Section</th>
                  <th className="px-4 py-3">Products</th>
                  <th className="px-4 py-3">Timer</th>
                  <th className="px-4 py-3">Order</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleSections.map((s) => (
                  <tr key={s.id}>
                    <td className="px-4 py-3 font-bold text-slate-900">
                      {s.title}
                      <p className="font-normal text-[11px] text-slate-400">
                        /{s.slug}
                      </p>
                    </td>
                    <td className="px-4 py-3">{s.products.length} selected</td>
                    <td className="px-4 py-3">
                      {s.hasCountdown ? (
                        s.countdownEndsAt ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
                            <Clock className="h-3 w-3" />
                            <span>
                              {new Date(s.countdownEndsAt) > new Date()
                                ? "Active"
                                : "Expired"}
                            </span>
                          </span>
                        ) : (
                          <span className="text-amber-600">No end date</span>
                        )
                      ) : (
                        "Off"
                      )}
                    </td>
                    <td className="px-4 py-3">{s.sortOrder}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 font-bold ${
                          s.isActive
                            ? "bg-emerald-100 text-[#128C7E]"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {s.isActive ? "Visible" : "Hidden"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {canWrite && (
                        <div className="inline-flex gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(s.id);
                              setTitle(s.title);
                              setSlug(s.slug);
                              setHasCountdown(s.hasCountdown);
                              setCountdownEndsAt(
                                s.countdownEndsAt
                                  ? toLocalDateTimeInput(s.countdownEndsAt)
                                  : ""
                              );
                              setSortOrder(String(s.sortOrder));
                              setMaxItems(String(s.maxItems));
                              setIsActive(s.isActive);
                              setSelectedProducts(
                                s.products.map((p) => p.product)
                              );
                            }}
                            className="rounded p-1.5 text-slate-600 hover:bg-slate-100"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDelete(s)}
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
            page={sectionsPage}
            limit={sectionsLimit}
            total={sectionsTotal}
            totalPages={sectionsTotalPages}
            onPageChange={setSectionsPage}
            onLimitChange={setSectionsLimit}
            itemLabel="sections"
          />
        </div>
      </div>

      {/* Scalable Searchable Product Selector Modal */}
      {pickerOpen && (
        <div className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-900/60 p-3 sm:p-4">
          <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b px-5 py-3.5">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Select Products for Section
                </h3>
                <p className="text-[11px] text-slate-500">
                  {selectedProducts.length} selected • Search across {pickerTotalCount} products by name or category
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                aria-label="Close product selector"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Filter & Tab Toolbar */}
            <div className="flex flex-wrap items-center gap-2.5 border-b bg-slate-50 px-5 py-3 text-xs">
              <div className="flex rounded-lg border border-slate-200 bg-white p-0.5">
                <button
                  type="button"
                  onClick={() => setPickerTab("all")}
                  className={`rounded-md px-3 py-1.5 font-bold ${
                    pickerTab === "all"
                      ? "bg-[#128C7E] text-white"
                      : "text-slate-600"
                  }`}
                >
                  All Products
                </button>
                <button
                  type="button"
                  onClick={() => setPickerTab("selected")}
                  className={`rounded-md px-3 py-1.5 font-bold ${
                    pickerTab === "selected"
                      ? "bg-[#128C7E] text-white"
                      : "text-slate-600"
                  }`}
                >
                  Selected ({selectedProducts.length})
                </button>
              </div>

              {pickerTab === "all" && (
                <>
                  <div className="flex h-9 min-w-[180px] flex-1 items-center rounded-lg border border-slate-200 bg-white px-3">
                    <Search className="mr-2 h-4 w-4 shrink-0 text-slate-400" />
                    <input
                      type="search"
                      value={pickerQuery}
                      onChange={(e) => {
                        setPickerQuery(e.target.value);
                        setPickerPage(1);
                      }}
                      placeholder="Search products by title..."
                      className="w-full text-xs focus:outline-none"
                    />
                  </div>
                  <select
                    value={pickerCatId}
                    onChange={(e) => {
                      setPickerCatId(e.target.value);
                      setPickerPage(1);
                    }}
                    className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium"
                  >
                    <option value="">All Categories</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </>
              )}
            </div>

            {/* Product List with Thumbnails */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5">
              {pickerTab === "selected" ? (
                selectedProducts.length === 0 ? (
                  <p className="py-12 text-center text-xs text-slate-400">
                    No products selected yet.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {selectedProducts.map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-[#128C7E] bg-[#E6F4F1]/30 p-2.5"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <img
                            src={
                              p.images?.[0]?.url ||
                              "/images/product-placeholder.svg"
                            }
                            alt={p.title}
                            className="h-12 w-12 shrink-0 rounded-lg border border-slate-100 bg-white object-contain p-1"
                          />
                          <div className="min-w-0">
                            <p className="line-clamp-2 text-xs font-bold text-slate-900">
                              {p.title}
                            </p>
                            {p.baseSalePrice !== undefined && (
                              <p className="mt-0.5 text-[11px] font-bold text-[#128C7E]">
                                {formatBdt(p.baseSalePrice)}
                              </p>
                            )}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleProductSelection(p)}
                          className="shrink-0 rounded-lg border border-red-200 bg-white px-2.5 py-1 text-[11px] font-bold text-red-600 hover:bg-red-50"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                )
              ) : pickerLoading ? (
                <div className="py-12 text-center text-xs text-slate-500">
                  Searching catalog...
                </div>
              ) : pickerProducts.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-500">
                  No matching products found.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {pickerProducts.map((p) => {
                    const checked = selectedProductIds.includes(p.id);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => toggleProductSelection(p)}
                        className={`flex items-center justify-between gap-3 rounded-xl border p-2.5 text-left transition-colors ${
                          checked
                            ? "border-[#128C7E] bg-[#E6F4F1]/40"
                            : "border-slate-200 bg-white hover:border-[#F05C4F]"
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <img
                            src={
                              p.images?.[0]?.url ||
                              "/images/product-placeholder.svg"
                            }
                            alt={p.title}
                            className="h-12 w-12 shrink-0 rounded-lg border border-slate-100 bg-white object-contain p-1"
                          />
                          <div className="min-w-0">
                            <p className="line-clamp-2 text-xs font-bold text-slate-900">
                              {p.title}
                            </p>
                            <div className="mt-0.5 flex items-center gap-2 text-[11px]">
                              {p.baseSalePrice !== undefined && (
                                <span className="font-bold text-[#F05C4F]">
                                  {formatBdt(p.baseSalePrice)}
                                </span>
                              )}
                              {p.category?.name && (
                                <span className="truncate text-slate-500">
                                  • {p.category.name}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${
                            checked
                              ? "border-[#128C7E] bg-[#128C7E] text-white"
                              : "border-slate-300 bg-white text-transparent"
                          }`}
                        >
                          <Check className="h-3.5 w-3.5" />
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Footer Pagination & Done */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t bg-slate-50 px-5 py-3 text-xs">
              {pickerTab === "all" && pickerTotalPages > 1 ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={pickerPage <= 1}
                    onClick={() => setPickerPage((p) => Math.max(1, p - 1))}
                    className="rounded border bg-white px-2.5 py-1 font-semibold disabled:opacity-40"
                  >
                    Prev
                  </button>
                  <span className="text-slate-600">
                    Page {pickerPage} / {pickerTotalPages}
                  </span>
                  <button
                    type="button"
                    disabled={pickerPage >= pickerTotalPages}
                    onClick={() =>
                      setPickerPage((p) => Math.min(pickerTotalPages, p + 1))
                    }
                    className="rounded border bg-white px-2.5 py-1 font-semibold disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              ) : (
                <span className="font-semibold text-slate-600">
                  {selectedProducts.length} product(s) selected for section
                </span>
              )}

              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                className="rounded-lg bg-[#F05C4F] px-5 py-2 font-bold text-white hover:bg-[#df4d40]"
              >
                Done ({selectedProducts.length})
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
