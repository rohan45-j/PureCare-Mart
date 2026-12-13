"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { AutoScrollCarousel } from "./AutoScrollCarousel";
import { SafeImage } from "./SafeImage";

export interface BrandSlideDto {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
}

export function BrandCarousel({ brands }: { brands: BrandSlideDto[] }) {
  return (
    <AutoScrollCarousel
      items={brands}
      speedPxPerMs={0.038}
      leftLabel="Scroll brands left"
      rightLabel="Scroll brands right"
      getKey={(brand, idx) => `${brand.id}-${idx}`}
      renderItem={(brand) => (
        <Link
          href={`/brands/${brand.slug}`}
          className="group flex w-[calc(50%-5px)] shrink-0 flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/90 bg-white text-center shadow-xs transition-all duration-300 ease-out hover:-translate-y-1 hover:border-[#128C7E] hover:shadow-md active:scale-[0.98] sm:w-[calc(33.333%-10px)] md:w-[calc(25%-11px)] lg:w-[calc(20%-11.2px)]"
        >
          <div className="flex h-28 w-full items-center justify-center bg-white p-3 sm:h-32 sm:p-3.5">
            {brand.logoUrl ? (
              <SafeImage
                src={brand.logoUrl}
                alt={brand.name}
                fallbackSrc="/images/brand-logo.svg"
                className="mx-auto h-full w-full object-contain object-center transition-transform duration-300 group-hover:scale-105"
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
              <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
            </span>
          </div>
        </Link>
      )}
    />
  );
}
