"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronDown,
  ChevronRight,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { ProductCard } from "./ProductCard";
import type { ProductCardData } from "./QuickViewModal";

export interface SidebarCategoryNode {
  id: string;
  name: string;
  slug: string;
  children: Array<{ id: string; name: string; slug: string }>;
}

export interface SidebarBrandNode {
  id: string;
  name: string;
  slug: string;
}

interface CatalogExplorerProps {
  basePath: string;
  heading: string;
  subheading?: string | null;
  breadcrumbs: Array<{ label: string; href?: string }>;
  products: ProductCardData[];
  total: number;
  page: number;
  limit: number;
  categories: SidebarCategoryNode[];
  brands: SidebarBrandNode[];
  activeFilters: {
    q?: string;
    category?: string;
    brand?: string;
    section?: string;
    minPrice?: string;
    maxPrice?: string;
    inStock?: boolean;
    sort?: string;
  };
}

export function CatalogExplorer({
  basePath,
  heading,
  subheading,
  breadcrumbs,
  products,
  total,
  page,
  limit,
  categories,
  brands,
  activeFilters,
}: CatalogExplorerProps) {
  const router = useRouter();
  const { locale, t, tLabel } = useLocale();
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [minPrice, setMinPrice] = useState(activeFilters.minPrice ?? "");
  const [maxPrice, setMaxPrice] = useState(activeFilters.maxPrice ?? "");

  const totalPages = Math.max(1, Math.ceil(total / limit));

  function buildUrl(overrides: Record<string, string | undefined>) {
    const params = new URLSearchParams();
    const merged: Record<string, string | undefined> = {
      q: activeFilters.q,
      category: activeFilters.category,
      brand: activeFilters.brand,
      section: activeFilters.section,
      minPrice: activeFilters.minPrice,
      maxPrice: activeFilters.maxPrice,
      inStock: activeFilters.inStock ? "true" : undefined,
      sort: activeFilters.sort,
      ...overrides,
    };

    for (const [k, v] of Object.entries(merged)) {
      if (v && v.trim() !== "") {
        params.set(k, v);
      }
    }
    const qs = params.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  }

  function applyPrice(e: React.FormEvent) {
    e.preventDefault();
    setMobileFilterOpen(false);
    router.push(
      buildUrl({
        minPrice: minPrice.trim() || undefined,
        maxPrice: maxPrice.trim() || undefined,
        page: "1",
      })
    );
  }

  const sidebarContent = (
    <div className="space-y-5">
      {/* Categories Accordion Card */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
        <div className="bg-[var(--shop-primary,#F05C4F)] px-4 py-3 text-sm font-bold text-white">
          {t("common.categories")}
        </div>
        <div className="divide-y divide-slate-100">
          {categories.length === 0 ? (
            <p className="px-4 py-3 text-xs text-slate-500">
              {t("header.noCategories")}
            </p>
          ) : (
            categories.map((cat) => {
            const isSelected =
              activeFilters.category === cat.slug ||
              cat.children.some((c) => c.slug === activeFilters.category);
            return (
              <div key={cat.id}>
                <Link
                  href={buildUrl({ category: cat.slug, page: "1" })}
                  onClick={() => setMobileFilterOpen(false)}
                  className={`flex items-center justify-between px-4 py-2.5 text-sm font-medium transition-colors ${
                    isSelected
                      ? "bg-[#F05C4F]/15 font-semibold text-[#F05C4F]"
                      : "text-[#222222] hover:bg-slate-50"
                  }`}
                >
                  <span>{cat.name}</span>
                  {cat.children.length > 0 ? (
                    isSelected ? (
                      <ChevronDown className="h-4 w-4" />
                    ) : (
                      <ChevronRight className="h-4 w-4 text-slate-400" />
                    )
                  ) : (
                    <ChevronRight className="h-4 w-4 text-slate-400" />
                  )}
                </Link>

                {isSelected && cat.children.length > 0 && (
                  <div className="space-y-0.5 bg-slate-50/70 pb-2 pl-6 pr-3 pt-1">
                    {cat.children.map((sub) => (
                      <Link
                        key={sub.id}
                        href={buildUrl({ category: sub.slug, page: "1" })}
                        onClick={() => setMobileFilterOpen(false)}
                        className={`flex items-center justify-between rounded px-2 py-1.5 text-xs font-medium ${
                          activeFilters.category === sub.slug
                            ? "text-[#F05C4F] font-bold"
                            : "text-slate-600 hover:text-[#F05C4F]"
                        }`}
                      >
                        <span>{sub.name}</span>
                        <ChevronRight className="h-3.5 w-3.5" />
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            );
          })
          )}
        </div>
      </div>

      {/* Availability Filter */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
        <h3 className="mb-2.5 text-sm font-bold text-[#222222]">
          {locale === "bn" ? "স্টক অবস্থা" : "Availability"}
        </h3>
        <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={Boolean(activeFilters.inStock)}
            onChange={(e) => {
              setMobileFilterOpen(false);
              router.push(
                buildUrl({
                  inStock: e.target.checked ? "true" : undefined,
                  page: "1",
                })
              );
            }}
            className="h-4 w-4 accent-[#128C7E]"
          />
          <span>{t("catalog.inStock")}</span>
        </label>
      </div>

      {/* Price Range Filter */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
        <h3 className="mb-2.5 text-sm font-bold text-[#222222]">
          {t("catalog.priceRange")} (৳)
        </h3>
        <form onSubmit={applyPrice} className="space-y-2.5">
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              min="0"
              placeholder={locale === "bn" ? "সর্বনিম্ন" : "Min"}
              value={minPrice}
              onChange={(e) => setMinPrice(e.target.value)}
              className="h-9 w-full rounded-lg border border-slate-300 px-2.5 text-xs focus:border-[#F05C4F] focus:outline-none"
            />
            <input
              type="number"
              min="0"
              placeholder={locale === "bn" ? "সর্বোচ্চ" : "Max"}
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              className="h-9 w-full rounded-lg border border-slate-300 px-2.5 text-xs focus:border-[#F05C4F] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="h-9 w-full rounded-lg bg-[#128C7E] text-xs font-bold text-white transition-all duration-200 hover:bg-[#0e7367] active:scale-[0.98]"
          >
            {t("common.apply")}
          </button>
        </form>
      </div>

      {/* Brands Filter */}
      {brands.length > 0 && (
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
          <h3 className="mb-2.5 text-sm font-bold text-[#222222]">{t("common.brands")}</h3>
          <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
            {brands.map((brand) => {
              const active = activeFilters.brand === brand.slug;
              return (
                <Link
                  key={brand.id}
                  href={buildUrl({
                    brand: active ? undefined : brand.slug,
                    page: "1",
                  })}
                  onClick={() => setMobileFilterOpen(false)}
                  className={`flex items-center justify-between rounded px-2 py-1 text-xs font-medium ${
                    active
                      ? "bg-[#128C7E]/10 font-bold text-[#128C7E]"
                      : "text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <span>{brand.name}</span>
                  {active && <span>✓</span>}
                </Link>
              );
            })}
          </div>
        </div>
      )}

      <Link
        href={basePath}
        onClick={() => setMobileFilterOpen(false)}
        className="block w-full rounded border border-slate-300 bg-white py-2 text-center text-xs font-semibold text-slate-700 hover:border-[#F05C4F] hover:text-[#F05C4F]"
      >
        {t("catalog.clearAll")}
      </Link>
    </div>
  );

  return (
    <div className="mx-auto max-w-[1340px] px-3 py-5 md:px-4 md:py-7">
      {/* Breadcrumb */}
      <nav
        aria-label="Breadcrumb"
        className="mb-3 flex flex-wrap items-center gap-1.5 text-xs text-slate-500"
      >
        {breadcrumbs.map((crumb, idx) => (
          <React.Fragment key={crumb.label}>
            {idx > 0 && <ChevronRight className="h-3.5 w-3.5" />}
            {crumb.href ? (
              <Link href={crumb.href} className="hover:text-[#F05C4F]">
                {crumb.label}
              </Link>
            ) : (
              <span className="font-semibold text-[#222222]">{crumb.label}</span>
            )}
          </React.Fragment>
        ))}
      </nav>

      {/* Category / Catalog Banner */}
      <div className="mb-6 rounded-xl border border-slate-200 bg-gradient-to-r from-[#E6F4F1] via-white to-[#FEF2F2] px-5 py-5">
        <h1 className="text-xl font-bold text-[#222222] md:text-2xl">
          {tLabel(heading)}
        </h1>
        {subheading && (
          <p className="mt-1 text-sm text-slate-600">{subheading}</p>
        )}
      </div>

      {/* Main 2-Column Layout */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[260px_1fr] lg:items-start">
        {/* Desktop Sidebar (Sticky & Independently Scrollable) */}
        <aside className="hidden lg:sticky lg:top-[140px] lg:block lg:max-h-[calc(100vh-156px)] lg:overflow-y-auto lg:overscroll-contain lg:pr-1 [scrollbar-color:#cbd5e1_transparent] [scrollbar-width:thin]">
          {sidebarContent}
        </aside>

        {/* Product Listing Column */}
        <div>
          {/* Sort + Count + Mobile Filter Trigger */}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-2.5">
            <p className="text-xs font-medium text-slate-600 sm:text-sm">
              {t("catalog.showing", { count: products.length, total })}
            </p>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setMobileFilterOpen(true)}
                className="flex items-center gap-1.5 rounded border border-slate-300 px-3 py-1.5 text-xs font-semibold text-[#222222] lg:hidden"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-[#F05C4F]" />
                <span>{t("catalog.filters")}</span>
              </button>

              <select
                value={activeFilters.sort || "newest"}
                onChange={(e) =>
                  router.push(buildUrl({ sort: e.target.value, page: "1" }))
                }
                aria-label="Sort products"
                className="h-8 rounded border border-slate-300 bg-white px-2.5 text-xs font-medium text-[#222222] focus:border-[#F05C4F] focus:outline-none"
              >
                <option value="newest">{t("catalog.sortLatest")}</option>
                <option value="popular">{t("catalog.sortRating")}</option>
                <option value="price_asc">{t("catalog.sortPriceAsc")}</option>
                <option value="price_desc">{t("catalog.sortPriceDesc")}</option>
              </select>
            </div>
          </div>

          {products.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
              <p className="text-base font-semibold text-slate-700">
                {t("catalog.noProducts")}
              </p>
              <Link
                href="/products"
                className="mt-4 inline-block rounded bg-[#F05C4F] px-5 py-2 text-sm font-semibold text-white"
              >
                {t("catalog.resetFilters")}
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {products.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="mt-7 flex items-center justify-center gap-2">
              {page > 1 && (
                <Link
                  href={buildUrl({ page: String(page - 1) })}
                  className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#F05C4F]"
                >
                  {t("admin.prev")}
                </Link>
              )}

              {Array.from({ length: totalPages }, (_, idx) => idx + 1)
                .slice(Math.max(0, page - 3), Math.min(totalPages, page + 2))
                .map((pNum) => (
                  <Link
                    key={pNum}
                    href={buildUrl({ page: String(pNum) })}
                    className={`rounded px-3 py-1.5 text-xs font-bold ${
                      pNum === page
                        ? "bg-[#F05C4F] text-white"
                        : "border border-slate-300 bg-white text-slate-700 hover:border-[#F05C4F]"
                    }`}
                  >
                    {pNum}
                  </Link>
                ))}

              {page < totalPages && (
                <Link
                  href={buildUrl({ page: String(page + 1) })}
                  className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#F05C4F]"
                >
                  {t("admin.next")}
                </Link>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      {mobileFilterOpen && (
        <div className="fixed inset-0 z-[100] flex justify-end lg:hidden">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileFilterOpen(false)}
          />
          <div className="relative z-10 h-full w-80 max-w-[88vw] overflow-y-auto bg-[#F8FAFC] p-4 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <span className="text-base font-bold text-[#222222]">
                {t("catalog.filters")}
              </span>
              <button
                type="button"
                onClick={() => setMobileFilterOpen(false)}
                className="p-1 text-slate-500"
                aria-label="Close filters"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {sidebarContent}
          </div>
        </div>
      )}
    </div>
  );
}
