import React from "react";
import Link from "next/link";
import { ArrowRight, Award, ChevronRight } from "lucide-react";
import { listPublicBrands } from "@/services/catalog.service";
import { SafeImage } from "@/components/storefront/SafeImage";
import { getServerI18n } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

export default async function BrandsDirectoryPage() {
  const [{ locale, t }, brands] = await Promise.all([
    getServerI18n(),
    listPublicBrands(),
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
        <span className="font-semibold text-slate-900">{t("common.brands")}</span>
      </nav>

      <div className="mb-7 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-gradient-to-r from-[#FEF2F2]/55 via-white to-[#E6F4F1]/55 px-4 py-4 shadow-xs sm:px-6 sm:py-5">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl md:text-3xl">
            {t("home.popularBrands")}
          </h1>
          <p className="mt-1 text-xs text-slate-600 sm:text-sm">
            {locale === "bn"
              ? "১০০% আসল বেবি কেয়ার, ডায়াপার, পুষ্টি ও পারিবারিক হাইজিন ব্র্যান্ডসমূহ।"
              : "Shop 100% authentic baby care, diaper, nutrition, and family hygiene brands."}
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

      {brands.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-12 text-center">
          <Award className="mx-auto mb-3 h-10 w-10 text-slate-400" />
          <p className="text-sm font-semibold text-slate-700">
            {locale === "bn" ? "কোনো ব্র্যান্ড পাওয়া যায়নি।" : "No active brands found right now."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5">
          {brands.map((brand, idx) => (
            <Link
              key={brand.id}
              href={`/brands/${brand.slug}`}
              style={{ animationDelay: `${Math.min(idx * 45, 360)}ms` }}
              className="animate-fade-up group flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/90 bg-white text-center shadow-xs transition-all duration-300 ease-out hover:-translate-y-1.5 hover:border-[#128C7E] hover:shadow-lg active:scale-[0.98]"
            >
              <div className="flex h-28 w-full items-center justify-center bg-white p-3 sm:h-32 sm:p-3.5">
                {brand.logoUrl ? (
                  <SafeImage
                    src={brand.logoUrl}
                    alt={brand.name}
                    fallbackSrc="/images/brand-logo.svg"
                    className="mx-auto h-full w-full object-contain object-center transition-transform duration-300 ease-out group-hover:scale-105"
                  />
                ) : (
                  <span className="text-base font-extrabold tracking-tight text-slate-700 transition-colors group-hover:text-[#128C7E] sm:text-lg">
                    {brand.name}
                  </span>
                )}
              </div>

              <div className="flex w-full items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/40 px-3.5 py-2.5 transition-colors group-hover:bg-[#E6F4F1]/35">
                <span className="truncate text-xs font-bold text-slate-800 transition-colors group-hover:text-[#128C7E] sm:text-sm">
                  {brand.name}
                </span>
                <span className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-semibold text-slate-500 transition-colors group-hover:text-[#F05C4F]">
                  <span>Shop</span>
                  <ArrowRight className="h-3 w-3 transition-transform duration-200 group-hover:translate-x-0.5" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
