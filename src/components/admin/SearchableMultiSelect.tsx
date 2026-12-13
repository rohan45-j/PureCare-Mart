"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search, X } from "lucide-react";

export interface MultiSelectOption {
  value: string;
  label: string;
  subLabel?: string;
  imageUrl?: string | null;
  priceText?: string;
}

export function SearchableMultiSelect({
  values,
  onChange,
  options,
  placeholder = "Click to search & select...",
  searchPlaceholder = "Type to search...",
  className = "",
}: {
  values: string[];
  onChange: (nextValues: string[]) => void;
  options: MultiSelectOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selectedOptions = useMemo(
    () =>
      values
        .map((val) => options.find((o) => o.value === val))
        .filter((o): o is MultiSelectOption => Boolean(o)),
    [options, values]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        (o.subLabel && o.subLabel.toLowerCase().includes(q))
    );
  }, [options, query]);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, []);

  useEffect(() => {
    if (open) {
      setQuery("");
      const id = setTimeout(() => inputRef.current?.focus(), 20);
      return () => clearTimeout(id);
    }
  }, [open]);

  function toggleValue(val: string) {
    if (values.includes(val)) {
      onChange(values.filter((v) => v !== val));
    } else {
      onChange([...values, val]);
    }
  }

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-[38px] w-full cursor-pointer items-center justify-between gap-2 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-left text-xs transition-colors hover:border-slate-400 focus:border-[#128C7E] focus:outline-none"
      >
        <span className={selectedOptions.length > 0 ? "font-medium text-slate-900" : "text-slate-400"}>
          {selectedOptions.length > 0
            ? `${selectedOptions.length} product${selectedOptions.length > 1 ? "s" : ""} selected`
            : placeholder}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {selectedOptions.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {selectedOptions.map((item) => (
            <span
              key={item.value}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#128C7E]/30 bg-[#E6F4F1]/45 px-2.5 py-1 text-[11px] font-semibold text-slate-800"
            >
              <span className="max-w-[180px] truncate">{item.label}</span>
              <button
                type="button"
                onClick={() => toggleValue(item.value)}
                aria-label={`Remove ${item.label}`}
                className="cursor-pointer text-slate-500 hover:text-red-600"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      {open && (
        <div className="animate-fade-up absolute left-0 right-0 z-50 mt-1 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
          <div className="flex items-center gap-2 border-b border-slate-100 px-2.5 py-2">
            <Search className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={searchPlaceholder}
              className="w-full text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="text-slate-400 hover:text-slate-600"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="max-h-56 divide-y divide-slate-100 overflow-y-auto">
            {filtered.length === 0 ? (
              <div className="px-3 py-4 text-center text-xs text-slate-400">
                No matching products found
              </div>
            ) : (
              filtered.map((opt) => {
                const checked = values.includes(opt.value);
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => toggleValue(opt.value)}
                    className={`flex w-full cursor-pointer items-center justify-between gap-2.5 px-3 py-2 text-left text-xs transition-colors hover:bg-slate-50 ${
                      checked ? "bg-[#E6F4F1]/40" : ""
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                          checked
                            ? "border-[#128C7E] bg-[#128C7E] text-white"
                            : "border-slate-300 bg-white"
                        }`}
                      >
                        {checked && <Check className="h-3 w-3" />}
                      </span>
                      {opt.imageUrl !== undefined && (
                        <img
                          src={opt.imageUrl || "/images/product-placeholder.svg"}
                          alt={opt.label}
                          className="h-7 w-7 shrink-0 rounded border border-slate-200 bg-white object-contain p-0.5"
                        />
                      )}
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-800">
                          {opt.label}
                        </p>
                        {opt.subLabel && (
                          <p className="truncate text-[10px] text-slate-500">
                            {opt.subLabel}
                          </p>
                        )}
                      </div>
                    </div>
                    {opt.priceText && (
                      <span className="shrink-0 font-bold text-[#F05C4F]">
                        {opt.priceText}
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
