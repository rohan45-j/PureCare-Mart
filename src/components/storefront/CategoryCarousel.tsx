"use client";

import React from "react";
import Link from "next/link";
import { AutoScrollCarousel } from "./AutoScrollCarousel";
import { SafeImage } from "./SafeImage";

export interface CategorySlideDto {
  id: string;
  name: string;
  slug: string;
  iconUrl: string | null;
}

export function CategoryCarousel({
  categories,
}: {
  categories: CategorySlideDto[];
}) {
  return (
    <AutoScrollCarousel
      items={categories}
      leftLabel="Scroll categories left"
      rightLabel="Scroll categories right"
      getKey={(cat, idx) => `${cat.id}-${idx}`}
      renderItem={(cat) => (
        <Link
          href={`/categories/${cat.slug}`}
          className="group flex w-[calc(33.333%-6.7px)] shrink-0 flex-col items-center justify-start rounded-2xl border border-[#E2E8F0] bg-white px-2 py-2.5 text-center shadow-xs transition-all duration-300 ease-out hover:-translate-y-1 hover:border-[#128C7E] hover:shadow-md active:scale-[0.98] sm:w-[calc(33.333%-10px)] sm:px-3 sm:py-4 md:w-[calc(25%-11px)] lg:w-[calc(20%-11.2px)]"
        >
          <div className="mb-2 flex h-16 w-16 items-center justify-center overflow-hidden rounded-xl bg-slate-50 p-1.5 ring-1 ring-slate-100 transition-all duration-300 ease-out group-hover:scale-105 group-hover:bg-[#E6F4F1]/60 group-hover:ring-[#128C7E]/30 sm:mb-3 sm:h-24 sm:w-24 sm:rounded-2xl sm:p-2">
            <SafeImage
              src={cat.iconUrl}
              alt={cat.name}
              className="h-full w-full object-contain transition-transform duration-300 ease-out group-hover:scale-110"
            />
          </div>
          <span className="line-clamp-2 min-h-[2rem] text-[11px] font-bold leading-tight text-[#1E293B] transition-colors group-hover:text-[#128C7E] sm:line-clamp-1 sm:min-h-0 sm:text-sm">
            {cat.name}
          </span>
        </Link>
      )}
    />
  );
}
