"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Edit2, Plus, Search, Trash2, X } from "lucide-react";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { formatBdt } from "@/lib/utils/format";
import { AccessDeniedCard } from "@/components/admin/AccessDeniedCard";
import { AdminImageUpload } from "@/components/admin/AdminImageUpload";
import { AdminTablePagination } from "@/components/admin/AdminTablePagination";
import { SearchableMultiSelect } from "@/components/admin/SearchableMultiSelect";
import { SearchableSelect } from "@/components/admin/SearchableSelect";
import { useAdmin } from "@/components/admin/AdminProviders";
import { useLocale } from "@/components/i18n/LocaleProvider";

interface VariantForm {
  id?: string;
  sku: string;
  title: string;
  size: string;
  colorName: string;
  regularPrice: string;
  salePrice: string;
  weightGrams: string;
  stockQty: string;
  lowStockThreshold: string;
  isDefault: boolean;
}

interface ProductDto {
  id: string;
  title: string;
  slug: string;
  shortDescription: string | null;
  descriptionHtml: string | null;
  categoryId: string;
  brandId: string | null;
  baseRegularPrice: string | number;
  baseSalePrice: string | number;
  weightGrams?: number;
  isActive: boolean;
  isFeatured: boolean;
  metaTitle: string | null;
  metaDescription: string | null;
  category: { id: string; name: string };
  brand: { id: string; name: string } | null;
  images: Array<{ id: string; url: string; altText: string | null; isPrimary: boolean }>;
  variants: Array<{
    id: string;
    sku: string;
    title: string;
    size: string | null;
    colorName: string | null;
    regularPrice: string | number;
    salePrice: string | number;
    weightGrams?: number | null;
    isDefault: boolean;
    inventory: { quantityOnHand: number; lowStockThreshold: number } | null;
  }>;
  homepageSections?: Array<{ sectionId: string }>;
  relatedProductIds?: string[];
}

export default function AdminProductsPage() {
  const { hasPermission, notify, confirm } = useAdmin();
  const { locale, t } = useLocale();
  const canRead = hasPermission(PERMISSIONS.PRODUCTS_READ);
  const canWrite = hasPermission(PERMISSIONS.PRODUCTS_WRITE);
  const canDelete = hasPermission(PERMISSIONS.PRODUCTS_DELETE);

  const [products, setProducts] = useState<ProductDto[]>([]);
  const [catalogOptions, setCatalogOptions] = useState<ProductDto[]>([]);
  const [categories, setCategories] = useState<Array<{ id: string; name: string }>>([]);
  const [brands, setBrands] = useState<Array<{ id: string; name: string }>>([]);
  const [sections, setSections] = useState<Array<{ id: string; title: string }>>([]);

  const [q, setQ] = useState("");
  const [catFilter, setCatFilter] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [shortDescription, setShortDescription] = useState("");
  const [descriptionHtml, setDescriptionHtml] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [brandId, setBrandId] = useState("");
  const [baseRegularPrice, setBaseRegularPrice] = useState("");
  const [baseSalePrice, setBaseSalePrice] = useState("");
  const [weightValue, setWeightValue] = useState("0");
  const [weightUnit, setWeightUnit] = useState<"g" | "kg">("g");
  const [isActive, setIsActive] = useState(true);
  const [isFeatured, setIsFeatured] = useState(false);
  const [metaTitle, setMetaTitle] = useState("");
  const [metaDescription, setMetaDescription] = useState("");
  const [imageUrlsText, setImageUrlsText] = useState("");
  const [selectedSectionIds, setSelectedSectionIds] = useState<string[]>([]);
  const [relatedProductIds, setRelatedProductIds] = useState<string[]>([]);
  const [variants, setVariants] = useState<VariantForm[]>([
    {
      sku: "",
      title: "Standard Pack",
      size: "",
      colorName: "",
      regularPrice: "",
      salePrice: "",
      weightGrams: "",
      stockQty: "20",
      lowStockThreshold: "5",
      isDefault: true,
    },
  ]);
  const [saving, setSaving] = useState(false);

  const loadProducts = useCallback(async () => {
    if (!canRead) return;
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
      });
      if (q.trim()) params.set("q", q.trim());
      if (catFilter) params.set("categoryId", catFilter);
      const res = await fetch(`/api/admin/products?${params.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setProducts(json.data ?? []);
        setTotal(json.meta?.total ?? (json.data?.length ?? 0));
        setTotalPages(json.meta?.totalPages ?? 1);
      }
    } finally {
      setLoading(false);
    }
  }, [canRead, page, limit, q, catFilter]);

  useEffect(() => {
    void loadProducts();
  }, [loadProducts]);

  useEffect(() => {
    if (!canRead) return;
    Promise.all([
      fetch("/api/admin/categories").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/admin/brands").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/admin/homepage-sections").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/admin/products?limit=100").then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([cats, brs, secs, prods]) => {
        if (cats?.success) setCategories(cats.data ?? []);
        if (brs?.success) setBrands(brs.data ?? []);
        if (secs?.success) setSections(secs.data ?? []);
        if (prods?.success) setCatalogOptions(prods.data ?? []);
      })
      .catch(() => {});
  }, [canRead]);

  if (!canRead) return <AccessDeniedCard permission={PERMISSIONS.PRODUCTS_READ} />;

  function openCreate() {
    setFormError(null);
    setEditingId(null);
    setTitle("");
    setSlug("");
    setShortDescription("");
    setDescriptionHtml("");
    setCategoryId(categories[0]?.id ?? "");
    setBrandId("");
    setBaseRegularPrice("");
    setBaseSalePrice("");
    setWeightValue("0");
    setWeightUnit("g");
    setIsActive(true);
    setIsFeatured(false);
    setMetaTitle("");
    setMetaDescription("");
    setImageUrlsText("");
    setSelectedSectionIds([]);
    setRelatedProductIds([]);
    setVariants([
      {
        sku: "",
        title: "Standard Pack",
        size: "",
        colorName: "",
        regularPrice: "",
        salePrice: "",
        weightGrams: "",
        stockQty: "20",
        lowStockThreshold: "5",
        isDefault: true,
      },
    ]);
    setModalOpen(true);
  }

  async function openEdit(id: string) {
    const res = await fetch(`/api/admin/products/${id}`, { cache: "no-store" });
    const json = await res.json();
    if (!res.ok || !json.success) {
      notify(json.error?.message || "Failed to load product", "error");
      return;
    }
    const p: ProductDto = json.data;
    setFormError(null);
    setEditingId(p.id);
    setTitle(p.title);
    setSlug(p.slug);
    setShortDescription(p.shortDescription ?? "");
    setDescriptionHtml(p.descriptionHtml ?? "");
    setCategoryId(p.categoryId);
    setBrandId(p.brandId ?? "");
    setBaseRegularPrice(String(p.baseRegularPrice));
    setBaseSalePrice(String(p.baseSalePrice));
    const wg = p.weightGrams ?? 0;
    if (wg >= 1000 && wg % 100 === 0) {
      setWeightUnit("kg");
      setWeightValue(String(wg / 1000));
    } else {
      setWeightUnit("g");
      setWeightValue(String(wg));
    }
    setIsActive(p.isActive);
    setIsFeatured(p.isFeatured);
    setMetaTitle(p.metaTitle ?? "");
    setMetaDescription(p.metaDescription ?? "");
    setImageUrlsText(p.images.map((i) => i.url).join("\n"));
    setSelectedSectionIds(
      (p.homepageSections ?? []).map((s) => s.sectionId)
    );
    setRelatedProductIds(p.relatedProductIds ?? []);
    setVariants(
      p.variants.map((v) => ({
        id: v.id,
        sku: v.sku,
        title: v.title,
        size: v.size ?? "",
        colorName: v.colorName ?? "",
        regularPrice: String(v.regularPrice),
        salePrice: String(v.salePrice),
        weightGrams: v.weightGrams != null ? String(v.weightGrams) : "",
        stockQty: String(v.inventory?.quantityOnHand ?? 0),
        lowStockThreshold: String(v.inventory?.lowStockThreshold ?? 5),
        isDefault: v.isDefault,
      }))
    );
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (Number(baseSalePrice) > Number(baseRegularPrice)) {
      const msg = "Base Sale Price cannot exceed Base Regular Price.";
      setFormError(msg);
      notify(msg, "error");
      return;
    }
    for (let i = 0; i < variants.length; i += 1) {
      const v = variants[i];
      if (Number(v.salePrice) > Number(v.regularPrice)) {
        const msg = `Variant #${i + 1} (${v.title || v.sku || "Unnamed"}): Sale Price (৳${v.salePrice}) cannot exceed Regular Price (৳${v.regularPrice}).`;
        setFormError(msg);
        notify(msg, "error");
        return;
      }
    }

    setSaving(true);
    try {
      const images = imageUrlsText
        .split("\n")
        .map((u) => u.trim())
        .filter(Boolean)
        .map((url, idx) => ({
          url,
          sortOrder: idx,
          isPrimary: idx === 0,
        }));

      const payload = {
        title,
        slug: slug || undefined,
        shortDescription: shortDescription || null,
        descriptionHtml: descriptionHtml || null,
        categoryId,
        brandId: brandId || null,
        baseRegularPrice: Number(baseRegularPrice),
        baseSalePrice: Number(baseSalePrice),
        weightGrams: Math.max(
          0,
          Math.round(
            (Number(weightValue) || 0) * (weightUnit === "kg" ? 1000 : 1)
          )
        ),
        isActive,
        isFeatured,
        metaTitle: metaTitle || null,
        metaDescription: metaDescription || null,
        images,
        homepageSectionIds: selectedSectionIds,
        relatedProductIds,
        variants: variants.map((v, idx) => ({
          ...(v.id ? { id: v.id } : {}),
          sku: v.sku,
          title: v.title,
          size: v.size || null,
          colorName: v.colorName || null,
          regularPrice: Number(v.regularPrice),
          salePrice: Number(v.salePrice),
          weightGrams:
            v.weightGrams.trim() !== ""
              ? Math.max(0, Math.round(Number(v.weightGrams) || 0))
              : null,
          stockQty: Number(v.stockQty),
          lowStockThreshold: Number(v.lowStockThreshold),
          isDefault: idx === 0 ? true : v.isDefault,
          isActive: true,
        })),
      };

      const url = editingId
        ? `/api/admin/products/${editingId}`
        : "/api/admin/products";
      const res = await fetch(url, {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        const details = json.error?.details as
          | Record<string, string[]>
          | undefined;
        let friendly = json.error?.message || "Failed to save product";
        if (details && typeof details === "object") {
          const formatted = Object.entries(details)
            .map(([path, msgs]) => {
              const prettyPath = path
                .replace(/^variants\.(\d+)\./, (_, n) => `Variant #${Number(n) + 1} → `)
                .replace(/^images\.(\d+)\./, (_, n) => `Image #${Number(n) + 1} → `);
              return `${prettyPath}: ${(msgs ?? []).join(", ")}`;
            })
            .join(" | ");
          if (formatted) friendly = formatted;
        }
        setFormError(friendly);
        notify(friendly, "error");
        return;
      }

      setModalOpen(false);
      notify(editingId ? "Product updated" : "Product created");
      await loadProducts();
    } finally {
      setSaving(false);
    }
  }

  async function togglePublish(p: ProductDto) {
    const res = await fetch(`/api/admin/products/${p.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !p.isActive }),
    });
    const json = await res.json();
    if (res.ok && json.success) {
      notify(p.isActive ? "Product unpublished" : "Product published");
      await loadProducts();
    } else {
      notify(json.error?.message || "Failed to update status", "error");
    }
  }

  async function handleDelete(p: ProductDto) {
    const ok = await confirm({
      title: "Delete Product",
      message: `Are you sure you want to delete "${p.title}"? This action cannot be undone.`,
      confirmLabel: "Delete Product",
    });
    if (!ok) return;

    const res = await fetch(`/api/admin/products/${p.id}`, {
      method: "DELETE",
    });
    const json = await res.json();
    if (res.ok && json.success) {
      notify("Product deleted");
      await loadProducts();
    } else {
      notify(json.error?.message || "Cannot delete product (may be linked to orders)", "error");
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {t("admin.nav.products")}
          </h1>
          <p className="text-xs text-slate-500">
            {locale === "bn"
              ? "ক্যাটালগ পণ্য, ভ্যারিয়েন্ট, দাম, ওজন, ছবি এবং এসইও মেটাডাটা পরিচালনা করুন"
              : "Manage catalog items, variants, pricing, images, and SEO metadata"}
          </p>
        </div>
        {canWrite && (
          <button
            type="button"
            onClick={openCreate}
            className="flex items-center gap-1.5 rounded-lg bg-[#F05C4F] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#df4d40]"
          >
            <Plus className="h-4 w-4" />
            <span>{locale === "bn" ? "পণ্য যোগ করুন" : "Add Product"}</span>
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-3.5">
        <div className="flex h-9 w-full min-w-0 flex-1 items-center rounded-lg border border-slate-200 px-3 sm:min-w-[220px]">
          <Search className="mr-2 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder={locale === "bn" ? "পণ্যের নাম দিয়ে খুঁজুন..." : "Search by product title..."}
            className="w-full text-xs focus:outline-none"
          />
        </div>
        <SearchableSelect
          value={catFilter}
          onChange={(val) => {
            setCatFilter(val);
            setPage(1);
          }}
          options={categories.map((c) => ({ value: c.id, label: c.name }))}
          placeholder={t("header.allCategories")}
          emptyLabel={t("header.allCategories")}
          searchPlaceholder={locale === "bn" ? "ক্যাটাগরি খুঁজুন..." : "Search category filter..."}
          className="w-full sm:w-56"
        />
      </div>

      {/* Table */}
      <div className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">
            {t("common.loading")}
          </div>
        ) : products.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            {t("admin.noSearchMatches")}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead className="border-b bg-slate-50 font-bold text-slate-600">
                <tr>
                  <th className="px-4 py-3">{locale === "bn" ? "পণ্য" : "Product"}</th>
                  <th className="px-4 py-3">{locale === "bn" ? "ক্যাটাগরি / ব্র্যান্ড" : "Category / Brand"}</th>
                  <th className="px-4 py-3">{locale === "bn" ? "মূল্য" : "Price"}</th>
                  <th className="px-4 py-3">{locale === "bn" ? "স্টক" : "Stock"}</th>
                  <th className="px-4 py-3">{t("common.status")}</th>
                  <th className="px-4 py-3 text-right">{t("common.actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {products.map((p) => {
                  const totalStock = p.variants.reduce(
                    (s, v) => s + (v.inventory?.quantityOnHand ?? 0),
                    0
                  );
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <img
                            src={
                              p.images[0]?.url ||
                              "/images/product-placeholder.svg"
                            }
                            alt={p.title}
                            className="h-10 w-10 rounded border object-contain p-0.5"
                          />
                          <div>
                            <p className="font-bold text-slate-900">{p.title}</p>
                            <p className="text-[11px] text-slate-500">
                              {p.variants.length} variant(s) • /{p.slug}
                              {(p.weightGrams ?? 0) > 0 && (
                                <span className="ml-1.5 rounded bg-slate-100 px-1.5 py-0.5 font-semibold text-slate-700">
                                  {(p.weightGrams ?? 0) >= 1000
                                    ? `${Number(((p.weightGrams ?? 0) / 1000).toFixed(2))} kg`
                                    : `${p.weightGrams} g`}
                                </span>
                              )}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        <p>{p.category.name}</p>
                        <p className="text-[11px] text-slate-400">
                          {p.brand?.name || "No Brand"}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-bold text-[#F05C4F]">
                          {formatBdt(p.baseSalePrice)}
                        </p>
                        <p className="text-[11px] text-slate-400 line-through">
                          {formatBdt(p.baseRegularPrice)}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2 py-0.5 font-bold ${
                            totalStock <= 0
                              ? "bg-red-100 text-red-700"
                              : totalStock <= 5
                                ? "bg-amber-100 text-amber-700"
                                : "bg-emerald-100 text-[#128C7E]"
                          }`}
                        >
                          {totalStock} units
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          disabled={!canWrite}
                          onClick={() => void togglePublish(p)}
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            p.isActive
                              ? "bg-emerald-100 text-[#128C7E]"
                              : "bg-slate-200 text-slate-600"
                          }`}
                        >
                          {p.isActive ? "Published" : "Draft"}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {canWrite && (
                            <button
                              type="button"
                              onClick={() => void openEdit(p.id)}
                              aria-label="Edit product"
                              className="rounded p-1.5 text-slate-600 hover:bg-slate-100 hover:text-[#128C7E]"
                            >
                              <Edit2 className="h-4 w-4" />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => void handleDelete(p)}
                              aria-label="Delete product"
                              className="rounded p-1.5 text-slate-600 hover:bg-red-50 hover:text-red-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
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
          itemLabel="products"
        />
      </div>

      {/* Create/Edit Product Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 p-4">
          <div className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b pb-3">
              <h2 className="text-lg font-bold text-slate-900">
                {editingId ? "Edit Product" : "Create New Product"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4 text-xs">
              {/* Related Products (Single Compact Searchable Dropdown) */}
              <div>
                <label className="mb-1 block font-semibold text-slate-900">
                  Related Products (Optional)
                </label>
                <SearchableMultiSelect
                  values={relatedProductIds}
                  onChange={setRelatedProductIds}
                  options={catalogOptions
                    .filter((item) => item.id !== editingId)
                    .map((item) => ({
                      value: item.id,
                      label: item.title,
                      subLabel: `${item.category?.name ?? ""}${item.brand ? ` • ${item.brand.name}` : ""}`,
                      imageUrl: item.images?.[0]?.url ?? null,
                      priceText: formatBdt(item.baseSalePrice),
                    }))}
                  placeholder="Click to search & link related products (auto-fills if empty)..."
                  searchPlaceholder="Search product name, category, or brand..."
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold">Product Name *</label>
                  <input
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="h-9 w-full rounded border border-slate-300 px-3"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Slug (auto if blank)</label>
                  <input
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                    className="h-9 w-full rounded border border-slate-300 px-3"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Category *</label>
                  <SearchableSelect
                    required
                    value={categoryId}
                    onChange={setCategoryId}
                    options={categories.map((c) => ({
                      value: c.id,
                      label: c.name,
                    }))}
                    placeholder="Search & select category..."
                    searchPlaceholder="Type category name..."
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Brand</label>
                  <SearchableSelect
                    value={brandId}
                    onChange={setBrandId}
                    options={brands.map((b) => ({
                      value: b.id,
                      label: b.name,
                    }))}
                    placeholder="No Brand"
                    emptyLabel="No Brand"
                    searchPlaceholder="Type brand name..."
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Base Regular Price (৳) *</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={baseRegularPrice}
                    onChange={(e) => setBaseRegularPrice(e.target.value)}
                    className="h-9 w-full rounded border border-slate-300 px-3"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Base Discount/Sale Price (৳) *</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={baseSalePrice}
                    onChange={(e) => setBaseSalePrice(e.target.value)}
                    className="h-9 w-full rounded border border-slate-300 px-3"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block font-semibold">
                    Product Weight (for weight-based delivery charge)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min="0"
                      step={weightUnit === "kg" ? "0.01" : "1"}
                      placeholder="e.g. 500 or 1.5"
                      value={weightValue}
                      onChange={(e) => setWeightValue(e.target.value)}
                      className="h-9 w-40 rounded border border-slate-300 px-3"
                    />
                    <select
                      value={weightUnit}
                      onChange={(e) => {
                        const nextUnit = e.target.value as "g" | "kg";
                        const num = Number(weightValue) || 0;
                        if (nextUnit === "kg" && weightUnit === "g") {
                          setWeightValue(String(Number((num / 1000).toFixed(3))));
                        } else if (nextUnit === "g" && weightUnit === "kg") {
                          setWeightValue(String(Math.round(num * 1000)));
                        }
                        setWeightUnit(nextUnit);
                      }}
                      className="h-9 rounded border border-slate-300 bg-white px-2.5 font-semibold"
                    >
                      <option value="g">Grams (g)</option>
                      <option value="kg">Kilograms (kg)</option>
                    </select>
                    <span className="text-[11px] text-slate-500">
                      Stored as{" "}
                      <b>
                        {Math.max(
                          0,
                          Math.round(
                            (Number(weightValue) || 0) *
                              (weightUnit === "kg" ? 1000 : 1)
                          )
                        )}{" "}
                        g
                      </b>
                    </span>
                  </div>
                </div>
              </div>

              <div>
                <label className="mb-1 block font-semibold">Short Description</label>
                <input
                  value={shortDescription}
                  onChange={(e) => setShortDescription(e.target.value)}
                  className="h-9 w-full rounded border border-slate-300 px-3"
                />
              </div>

              <div>
                <label className="mb-1 block font-semibold">
                  Full Description / Specifications (HTML supported &amp; sanitized)
                </label>
                <textarea
                  rows={3}
                  value={descriptionHtml}
                  onChange={(e) => setDescriptionHtml(e.target.value)}
                  className="w-full rounded border border-slate-300 p-2.5"
                />
              </div>

              <div className="space-y-2">
                <AdminImageUpload
                  label="Upload & Append Product Images (Select 1 or Multiple)"
                  folder="products"
                  multiple
                  recommendedSize="Recommended: 800 × 800 px (1:1 Square)"
                  hint="Select 1 or multiple photos at once • Displayed in product cards & gallery • PNG, JPG, WebP, SVG • Max 5 MB each"
                  hideEmptyPreview
                  value=""
                  onChange={(url) => {
                    if (!url) return;
                    setImageUrlsText((prev) =>
                      prev.trim() ? `${prev.trim()}\n${url}` : url
                    );
                  }}
                  onMultipleChange={(urls) => {
                    setImageUrlsText((prev) => {
                      const existing = prev.trim();
                      const joined = urls.join("\n");
                      return existing ? `${existing}\n${joined}` : joined;
                    });
                  }}
                />
                <label className="block font-semibold">
                  Product Image URLs (one URL per line; first image is Primary)
                </label>
                <textarea
                  rows={2}
                  placeholder="https://res.cloudinary.com/... or /uploads/products/..."
                  value={imageUrlsText}
                  onChange={(e) => setImageUrlsText(e.target.value)}
                  className="w-full rounded border border-slate-300 p-2.5"
                />
                {imageUrlsText
                  .split("\n")
                  .map((u) => u.trim())
                  .filter(Boolean).length > 0 && (
                  <div className="flex flex-wrap gap-2.5 pt-1">
                    {imageUrlsText
                      .split("\n")
                      .map((u) => u.trim())
                      .filter(Boolean)
                      .map((url, idx, arr) => (
                        <div
                          key={`${url}-${idx}`}
                          className="relative flex w-28 flex-col items-center rounded-lg border border-slate-200 bg-slate-50 p-2"
                        >
                          {idx === 0 ? (
                            <span className="mb-1 rounded bg-[#128C7E] px-1.5 py-0.5 text-[9px] font-bold text-white">
                              Primary Image
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                const reordered = [
                                  url,
                                  ...arr.filter((_, i) => i !== idx),
                                ];
                                setImageUrlsText(reordered.join("\n"));
                              }}
                              className="mb-1 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[9px] font-semibold text-slate-600 hover:border-[#128C7E] hover:text-[#128C7E]"
                            >
                              Make Primary
                            </button>
                          )}
                          <img
                            src={url}
                            alt={`Product image ${idx + 1}`}
                            className="h-16 w-16 rounded border border-slate-100 bg-white object-contain p-0.5"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const next = arr.filter((_, i) => i !== idx);
                              setImageUrlsText(next.join("\n"));
                            }}
                            aria-label={`Remove image ${idx + 1}`}
                            className="absolute right-1 top-1 rounded-full bg-white p-0.5 text-slate-400 shadow-xs hover:text-red-600"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                  </div>
                )}
              </div>

              {/* Variants Builder */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <div className="mb-3 flex items-center justify-between">
                  <div>
                    <span className="font-bold text-slate-800">
                      Variants (SKU, Price &amp; Stock)
                    </span>
                    <p className="text-[11px] text-slate-500">
                      Each variant has its own SKU, regular/sale price, and inventory stock count
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setVariants((prev) => [
                        ...prev,
                        {
                          sku: "",
                          title: "",
                          size: "",
                          colorName: "",
                          regularPrice: baseRegularPrice || "",
                          salePrice: baseSalePrice || "",
                          weightGrams: "",
                          stockQty: "10",
                          lowStockThreshold: "5",
                          isDefault: false,
                        },
                      ])
                    }
                    className="shrink-0 rounded bg-[#128C7E] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#0e7367]"
                  >
                    + Add Variant
                  </button>
                </div>

                <div className="space-y-3">
                  {variants.map((v, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg border border-slate-200 bg-white p-3"
                    >
                      <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-1.5">
                        <span className="text-[11px] font-bold text-slate-700">
                          Variant #{idx + 1}
                          {idx === 0 ? " (Default)" : ""}
                        </span>
                        {variants.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setVariants((arr) =>
                                arr.filter((_, i) => i !== idx)
                              )
                            }
                            className="text-[11px] font-semibold text-red-600 hover:underline"
                          >
                            Remove
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                        <div>
                          <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                            SKU *
                          </label>
                          <input
                            required
                            placeholder="e.g. CS-PANT-M46"
                            value={v.sku}
                            onChange={(e) =>
                              setVariants((arr) =>
                                arr.map((x, i) =>
                                  i === idx ? { ...x, sku: e.target.value } : x
                                )
                              )
                            }
                            className="h-8 w-full rounded border border-slate-300 px-2"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                            Variant Title *
                          </label>
                          <input
                            required
                            placeholder="e.g. M (46 Pcs)"
                            value={v.title}
                            onChange={(e) =>
                              setVariants((arr) =>
                                arr.map((x, i) =>
                                  i === idx
                                    ? { ...x, title: e.target.value }
                                    : x
                                )
                              )
                            }
                            className="h-8 w-full rounded border border-slate-300 px-2"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                            Size
                          </label>
                          <input
                            placeholder="e.g. M / XL / 800g"
                            value={v.size}
                            onChange={(e) =>
                              setVariants((arr) =>
                                arr.map((x, i) =>
                                  i === idx ? { ...x, size: e.target.value } : x
                                )
                              )
                            }
                            className="h-8 w-full rounded border border-slate-300 px-2"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                            Color
                          </label>
                          <input
                            placeholder="Optional"
                            value={v.colorName}
                            onChange={(e) =>
                              setVariants((arr) =>
                                arr.map((x, i) =>
                                  i === idx
                                    ? { ...x, colorName: e.target.value }
                                    : x
                                )
                              )
                            }
                            className="h-8 w-full rounded border border-slate-300 px-2"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                            Regular Price (৳) *
                          </label>
                          <input
                            required
                            type="number"
                            min="1"
                            placeholder="480"
                            value={v.regularPrice}
                            onChange={(e) =>
                              setVariants((arr) =>
                                arr.map((x, i) =>
                                  i === idx
                                    ? { ...x, regularPrice: e.target.value }
                                    : x
                                )
                              )
                            }
                            className="h-8 w-full rounded border border-slate-300 px-2"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                            Sale Price (৳) *
                          </label>
                          <input
                            required
                            type="number"
                            min="1"
                            placeholder="390"
                            value={v.salePrice}
                            onChange={(e) =>
                              setVariants((arr) =>
                                arr.map((x, i) =>
                                  i === idx
                                    ? { ...x, salePrice: e.target.value }
                                    : x
                                )
                              )
                            }
                            className={`h-8 w-full rounded border px-2 ${
                              v.regularPrice !== "" &&
                              v.salePrice !== "" &&
                              Number(v.salePrice) > Number(v.regularPrice)
                                ? "border-red-500 bg-red-50 text-red-700"
                                : "border-slate-300"
                            }`}
                          />
                          {v.regularPrice !== "" &&
                            v.salePrice !== "" &&
                            Number(v.salePrice) > Number(v.regularPrice) && (
                              <span className="mt-0.5 block text-[10px] font-semibold text-red-600">
                                Sale price cannot exceed Regular price
                              </span>
                            )}
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                            Stock Qty *
                          </label>
                          <input
                            required
                            type="number"
                            min="0"
                            placeholder="60"
                            value={v.stockQty}
                            onChange={(e) =>
                              setVariants((arr) =>
                                arr.map((x, i) =>
                                  i === idx
                                    ? { ...x, stockQty: e.target.value }
                                    : x
                                )
                              )
                            }
                            className="h-8 w-full rounded border border-slate-300 px-2"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                            Low Stock Alert
                          </label>
                          <input
                            type="number"
                            min="0"
                            placeholder="5"
                            value={v.lowStockThreshold}
                            onChange={(e) =>
                              setVariants((arr) =>
                                arr.map((x, i) =>
                                  i === idx
                                    ? {
                                        ...x,
                                        lowStockThreshold: e.target.value,
                                      }
                                    : x
                                )
                              )
                            }
                            className="h-8 w-full rounded border border-slate-300 px-2"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                            Weight Override (g)
                          </label>
                          <input
                            type="number"
                            min="0"
                            placeholder="Uses product weight"
                            value={v.weightGrams}
                            onChange={(e) =>
                              setVariants((arr) =>
                                arr.map((x, i) =>
                                  i === idx
                                    ? { ...x, weightGrams: e.target.value }
                                    : x
                                )
                              )
                            }
                            className="h-8 w-full rounded border border-slate-300 px-2"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Homepage Sections + SEO + Flags */}
              {sections.length > 0 && (
                <div>
                  <label className="mb-1 block font-semibold">
                    Assign to Homepage Sections
                  </label>
                  <div className="flex flex-wrap gap-3">
                    {sections.map((s) => (
                      <label key={s.id} className="flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={selectedSectionIds.includes(s.id)}
                          onChange={(e) =>
                            setSelectedSectionIds((prev) =>
                              e.target.checked
                                ? [...prev, s.id]
                                : prev.filter((id) => id !== s.id)
                            )
                          }
                        />
                        <span>{s.title}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {/* Related Products (Single Compact Searchable Dropdown) */}
              <div>
                <label className="mb-1 block font-semibold text-slate-900">
                  Related Products (Optional)
                </label>
                <SearchableMultiSelect
                  values={relatedProductIds}
                  onChange={setRelatedProductIds}
                  options={catalogOptions
                    .filter((item) => item.id !== editingId)
                    .map((item) => ({
                      value: item.id,
                      label: item.title,
                      subLabel: `${item.category?.name ?? ""}${item.brand ? ` • ${item.brand.name}` : ""}`,
                      imageUrl: item.images?.[0]?.url ?? null,
                      priceText: formatBdt(item.baseSalePrice),
                    }))}
                  placeholder="Click to search & link related products (auto-fills if empty)..."
                  searchPlaceholder="Search product name, category, or brand..."
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input
                  placeholder="SEO Meta Title"
                  value={metaTitle}
                  onChange={(e) => setMetaTitle(e.target.value)}
                  className="h-9 rounded border border-slate-300 px-3"
                />
                <input
                  placeholder="SEO Meta Description"
                  value={metaDescription}
                  onChange={(e) => setMetaDescription(e.target.value)}
                  className="h-9 rounded border border-slate-300 px-3"
                />
              </div>

              <div className="flex items-center gap-6">
                <label className="flex items-center gap-2 font-semibold">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                  />
                  <span>Published</span>
                </label>
                <label className="flex items-center gap-2 font-semibold">
                  <input
                    type="checkbox"
                    checked={isFeatured}
                    onChange={(e) => setIsFeatured(e.target.checked)}
                  />
                  <span>Featured Product</span>
                </label>
              </div>

              {formError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
                  {formError}
                </div>
              )}

              <div className="flex justify-end gap-2 border-t pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border px-4 py-2 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-[#F05C4F] px-5 py-2 font-bold text-white hover:bg-[#df4d40] disabled:opacity-60"
                >
                  {saving ? "Saving..." : "Save Product"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
