"use client";

import React from "react";
import { Globe } from "lucide-react";
import { useLocale } from "./LocaleProvider";

export function LanguageSwitcher({
  variant = "light",
  compact = false,
}: {
  variant?: "light" | "dark";
  compact?: boolean;
}) {
  const { locale, setLocale } = useLocale();

  const isDark = variant === "dark";

  return (
    <div
      role="group"
      aria-label="Language switcher"
      className={`inline-flex shrink-0 items-center gap-0.5 rounded-full border p-0.5 text-[11px] font-bold transition-colors ${
        isDark
          ? "border-slate-700 bg-slate-800 text-slate-300"
          : "border-slate-200 bg-slate-100/90 text-slate-600"
      }`}
    >
      {!compact && (
        <Globe
          className={`ml-1.5 mr-0.5 hidden h-3.5 w-3.5 sm:block ${
            isDark ? "text-slate-400" : "text-[#128C7E]"
          }`}
          aria-hidden="true"
        />
      )}
      <button
        type="button"
        onClick={() => setLocale("en")}
        aria-pressed={locale === "en"}
        className={`rounded-full px-2 py-1 leading-none transition-all ${
          locale === "en"
            ? isDark
              ? "bg-[#F05C4F] text-white shadow-2xs"
              : "bg-white text-slate-900 shadow-2xs ring-1 ring-slate-200/80"
            : isDark
              ? "text-slate-400 hover:text-white"
              : "text-slate-600 hover:text-slate-900"
        }`}
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => setLocale("bn")}
        aria-pressed={locale === "bn"}
        className={`rounded-full px-2 py-1 leading-none transition-all ${
          locale === "bn"
            ? isDark
              ? "bg-[#F05C4F] text-white shadow-2xs"
              : "bg-white text-[#0F766E] shadow-2xs ring-1 ring-slate-200/80"
            : isDark
              ? "text-slate-400 hover:text-white"
              : "text-slate-600 hover:text-slate-900"
        }`}
      >
        বাংলা
      </button>
    </div>
  );
}
