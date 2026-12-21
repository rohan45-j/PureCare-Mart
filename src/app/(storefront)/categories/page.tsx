import React from "react";
import Link from "next/link";
import { ArrowRight, ChevronRight, Grid } from "lucide-react";
import { listPublicCategories } from "@/services/catalog.service";
import { SafeImage } from "@/components/storefront/SafeImage";
import { getServerI18n } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

export default async function CategoriesDirectoryPage() {
  const [{ locale, t }, categories] = await Promise.all([
    getServerI18n(),
    listPublicCategories(),
  ]);

  return (
    <div className="mx-auto max-w-[1440px] px-3 py-6 sm:px-6 sm:py-8 lg:px-8">
      <nav
        aria-label="Breadcrumb"
        className="mb-5 flex items-center gap-1.5 text-xs text-slate-500 sm:text-sm"
      >
        <Link href="/" className="transition-colors hover:text-[#F05C4F]">
          {t("common.home")}
        </Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <span className="font-semibold text-slate-900">{t("common.categories")}</span>
      </nav>

      <div className="mb-7 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-gradient-to-r from-[#E6F4F1]/55 via-white to-[#FEF2F2]/55 px-4 py-4 shadow-xs sm:px-6 sm:py-5">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl md:text-3xl">
            {t("header.allCategories")}
          </h1>
          <p className="mt-1 text-xs text-slate-600 sm:text-sm">
            {locale === "bn"
              ? "বেবি কেয়ার, ডায়াপার, ওয়াইপস, ফর্মুলা ও দৈনন্দিন পারিবারিক পণ্য দেখুন।"
              : "Explore baby care, diapers, wipes, formula, and daily family essentials."}
          </p>
        </div>
        <Link
          href="/products"
          className="group inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#F05C4F] hover:text-[#F05C4F] hover:shadow-sm active:scale-95 sm:text-sm"
        >
          <span>{t("catalog.allProducts")}</span>
          <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
        </Link>
      </div>

      {categories.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-12 text-center">
          <Grid className="mx-auto mb-3 h-10 w-10 text-slate-400" />
          <p className="text-sm font-semibold text-slate-700">
            {t("header.noCategories")}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5">
          {categories.map((cat, idx) => (
            <Link
              key={cat.id}
              href={`/categories/${cat.slug}`}
              style={{ animationDelay: `${Math.min(idx * 45, 360)}ms` }}
              className="animate-fade-up group flex flex-col items-center justify-center rounded-2xl border border-slate-200/90 bg-white px-3 py-5 text-center shadow-xs transition-all duration-300 ease-out hover:-translate-y-1.5 hover:border-[#128C7E] hover:shadow-lg active:scale-[0.98] sm:px-4 sm:py-6"
            >
              <div className="mb-3 flex h-20 w-20 items-center justify-center overflow-hidden rounded-2xl bg-slate-50/80 p-2 ring-1 ring-slate-100 transition-all duration-300 ease-out group-hover:scale-105 group-hover:bg-[#E6F4F1]/60 group-hover:ring-[#128C7E]/30 sm:h-24 sm:w-24">
                <SafeImage
                  src={cat.iconUrl}
                  alt={cat.name}
                  className="h-full w-full object-contain transition-transform duration-300 ease-out group-hover:scale-110"
                />
              </div>

              <h2 className="line-clamp-2 text-xs font-bold leading-snug text-slate-900 transition-colors duration-200 group-hover:text-[#128C7E] sm:text-sm md:text-[15px]">
                {cat.name}
              </h2>

              <span
                aria-hidden="true"
                className="mt-2.5 h-0.5 w-0 rounded-full bg-gradient-to-r from-[#128C7E] to-[#F05C4F] transition-all duration-300 ease-out group-hover:w-10"
              />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
