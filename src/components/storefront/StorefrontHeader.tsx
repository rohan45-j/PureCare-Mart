"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ChevronDown,
  ChevronRight,
  Heart,
  MapPin,
  Menu,
  Search,
  ShoppingCart,
  User,
  X,
} from "lucide-react";
import { formatBdt } from "@/lib/utils/format";
import { LanguageSwitcher } from "@/components/i18n/LanguageSwitcher";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { CartDrawer } from "./CartDrawer";
import { LocationPickerModal } from "./LocationPickerModal";
import { SafeImage } from "./SafeImage";
import { useStorefront } from "./StorefrontProviders";

export interface NavMenuNode {
  id: string;
  label: string;
  href: string;
  openInNewTab: boolean;
  children?: NavMenuNode[];
}

export interface CategoryNavNode {
  id: string;
  name: string;
  slug: string;
  iconUrl: string | null;
  children: Array<{ id: string; name: string; slug: string }>;
}

export interface PublicSettingsDto {
  storeName: string;
  tagline: string;
  logoUrl: string | null;
  faviconUrl?: string | null;
  supportEmail: string;
  supportPhone: string;
  whatsappNumber: string | null;
  address: string;
  currencySymbol: string;
  primaryColor?: string;
  secondaryColor?: string;
  fontFamily?: string;
  announcementText: string | null;
  announcementActive: boolean;
  showSearchBar: boolean;
  showWishlistButton: boolean;
  showCartButton: boolean;
  showAccountButton: boolean;
  showNewsletter: boolean;
  newsletterTitle: string;
  newsletterSubtitle: string;
  footerQuickTitle: string;
  footerUsefulTitle: string;
  footerCopyright: string | null;
  socialLinks: Record<string, string> | null;
}

interface SearchHit {
  id: string;
  title: string;
  slug: string;
  categoryName: string;
  primaryImageUrl: string | null;
  regularPrice: number;
  salePrice: number;
}

const SEARCH_HINTS = [
  "Search Baby Diapers, Pant System...",
  "Search Baby Wipes, Gentle Care...",
  "Search Formula Milk & Baby Care...",
  "Search Adult Diapers & Mom Care...",
];

export function StorefrontHeader({
  settings,
  headerMenus,
  categories,
}: {
  settings: PublicSettingsDto;
  headerMenus: NavMenuNode[];
  categories: CategoryNavNode[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { locale, t, tLabel } = useLocale();
  const {
    summary,
    customer,
    wishlistIds,
    deliveryLocation,
    setLocationModalOpen,
    setCartDrawerOpen,
  } = useStorefront();

  const locationDisplay = deliveryLocation
    ? deliveryLocation.label
      ? `${tLabel(deliveryLocation.label)} • ${deliveryLocation.area || tLabel(deliveryLocation.city)}`
      : deliveryLocation.area
        ? `${deliveryLocation.area}, ${tLabel(deliveryLocation.city)}`
        : tLabel(deliveryLocation.city)
    : t("header.selectLocation");

  const [query, setQuery] = useState("");
  const [typedHint, setTypedHint] = useState("");
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const [catDropdownOpen, setCatDropdownOpen] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [expandedCatIds, setExpandedCatIds] = useState<Set<string>>(new Set());
  const [announcementDismissed, setAnnouncementDismissed] = useState(false);
  const [mobileScrolled, setMobileScrolled] = useState(false);

  const searchBoxRef = useRef<HTMLDivElement>(null);
  const mobileSearchBoxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setMobileScrolled((prev) => {
        if (!prev && y > 40) return true;
        if (prev && y < 10) return false;
        return prev;
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    let hintIdx = 0;
    let charIdx = 0;
    let deleting = false;
    let timer: ReturnType<typeof setTimeout>;

    function step() {
      const current = SEARCH_HINTS[hintIdx];
      if (!deleting) {
        charIdx += 1;
        setTypedHint(current.slice(0, charIdx));
        if (charIdx >= current.length) {
          deleting = true;
          timer = setTimeout(step, 1500);
          return;
        }
        timer = setTimeout(step, 65);
      } else {
        charIdx -= 1;
        setTypedHint(current.slice(0, charIdx));
        if (charIdx <= 0) {
          deleting = false;
          hintIdx = (hintIdx + 1) % SEARCH_HINTS.length;
          timer = setTimeout(step, 300);
          return;
        }
        timer = setTimeout(step, 32);
      }
    }

    timer = setTimeout(step, 350);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    setMobileDrawerOpen(false);
    setCatDropdownOpen(false);
    setSearchOpen(false);
  }, [pathname]);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      const target = e.target as Node;
      const inDesktop = searchBoxRef.current?.contains(target);
      const inMobile = mobileSearchBoxRef.current?.contains(target);
      if (!inDesktop && !inMobile) {
        setSearchOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setHits([]);
      setSearching(false);
      return;
    }

    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(
          `/api/storefront/search?q=${encodeURIComponent(trimmed)}&limit=8`
        );
        if (res.ok) {
          const json = await res.json();
          setHits(json.data?.items ?? []);
          setSearchOpen(true);
        }
      } finally {
        setSearching(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [query]);

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = query.trim();
    setSearchOpen(false);
    if (trimmed) {
      router.push(`/search?q=${encodeURIComponent(trimmed)}`);
    } else {
      router.push("/products");
    }
  }

  return (
    <>
      <header className="sticky top-0 z-50 w-full border-b border-slate-200/80 bg-white/95 backdrop-blur-md shadow-[0_2px_14px_rgba(15,23,42,0.05)]">
        {/* Auto-Scrolling Announcement Bar */}
        {settings.announcementActive &&
          settings.announcementText &&
          !announcementDismissed && (
            <div
              className={`announcement-ticker relative flex items-center overflow-hidden bg-[var(--shop-secondary,#128C7E)] pr-9 text-xs font-semibold tracking-wide text-white transition-all duration-200 md:pointer-events-auto md:h-8 md:opacity-100 ${
                mobileScrolled
                  ? "pointer-events-none h-0 opacity-0"
                  : "h-8 opacity-100"
              }`}
            >
              <div className="animate-announcement-marquee items-center whitespace-nowrap">
                <div className="flex items-center gap-10 pr-10">
                  <span>{settings.announcementText}</span>
                  <span aria-hidden="true" className="opacity-60">•</span>
                  <span>{settings.announcementText}</span>
                  <span aria-hidden="true" className="opacity-60">•</span>
                  <span>{settings.announcementText}</span>
                  <span aria-hidden="true" className="opacity-60">•</span>
                </div>
                <div className="flex items-center gap-10 pr-10" aria-hidden="true">
                  <span>{settings.announcementText}</span>
                  <span className="opacity-60">•</span>
                  <span>{settings.announcementText}</span>
                  <span className="opacity-60">•</span>
                  <span>{settings.announcementText}</span>
                  <span className="opacity-60">•</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAnnouncementDismissed(true)}
                className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full bg-[#128C7E]/90 text-white/85 transition-colors hover:bg-black/15 hover:text-white"
                aria-label="Dismiss announcement"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

        {/* Desktop & Tablet Header */}
        <div className="hidden md:block">
          <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:gap-8 lg:px-8">
            {/* Logo */}
            <Link
              href="/"
              className="flex shrink-0 items-center"
              aria-label={settings.storeName}
            >
              <img
                src={settings.logoUrl || "/images/brand-logo.svg"}
                alt={settings.storeName}
                className="h-[52px] w-auto max-w-[235px] object-contain lg:h-[60px]"
              />
            </Link>

            {/* Arogga-style Location Selector Pill */}
            <button
              type="button"
              onClick={() => setLocationModalOpen(true)}
              className="hidden shrink-0 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2 text-left transition-all hover:border-[#128C7E] hover:bg-white lg:flex"
              aria-label="Select delivery location"
            >
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[#E6F4F1] text-[#128C7E]">
                <MapPin className="h-4 w-4" />
              </span>
              <div className="max-w-[140px]">
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  {t("header.deliverTo")}
                </span>
                <span className="flex items-center gap-1 truncate text-xs font-bold text-slate-800">
                  <span className="truncate">{locationDisplay}</span>
                  <ChevronDown className="h-3 w-3 shrink-0 text-slate-400" />
                </span>
              </div>
            </button>

            {/* Centered Search Bar with Live Autocomplete */}
            {settings.showSearchBar ? (
              <div ref={searchBoxRef} className="relative min-w-0 flex-1 max-w-[660px]">
                <form
                  onSubmit={handleSearchSubmit}
                  className="flex h-11 w-full items-center overflow-hidden rounded-xl border-2 border-[var(--shop-primary,#F05C4F)]/85 bg-slate-50/60 transition-all duration-200 focus-within:border-[#F05C4F] focus-within:bg-white focus-within:ring-4 focus-within:ring-[#F05C4F]/10"
                >
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onFocus={() => hits.length > 0 && setSearchOpen(true)}
                    placeholder={typedHint || " "}
                    aria-label="Search products"
                    className="h-full w-full px-3.5 text-sm text-[#222222] placeholder:text-slate-400 focus:outline-none"
                  />
                  <button
                    type="submit"
                    aria-label="Submit search"
                    className="flex h-full w-11 shrink-0 items-center justify-center text-[#F05C4F] transition-colors hover:bg-[#F05C4F] hover:text-white"
                  >
                    <Search className="h-4 w-4" />
                  </button>
                </form>

                {searchOpen && (
                  <div className="animate-fade-up absolute left-0 right-0 top-[48px] z-[60] max-h-[420px] overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-2xl">
                    {searching ? (
                      <div className="p-4 text-center text-sm text-slate-500">
                        Searching products...
                      </div>
                    ) : hits.length === 0 ? (
                      <div className="p-4 text-center text-sm text-slate-500">
                        No products matched &ldquo;{query}&rdquo;.
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-100">
                        {hits.map((hit) => (
                          <Link
                            key={hit.id}
                            href={`/product/${hit.slug}`}
                            onClick={() => setSearchOpen(false)}
                            className="flex items-center justify-between gap-3 px-3.5 py-2.5 transition-colors hover:bg-slate-50"
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <div className="h-11 w-11 shrink-0 overflow-hidden rounded border border-slate-100 bg-white">
                                <SafeImage
                                  src={hit.primaryImageUrl}
                                  alt={hit.title}
                                  className="h-full w-full object-contain p-0.5"
                                />
                              </div>
                              <div className="min-w-0">
                                <p className="truncate text-sm font-medium text-[#222222]">
                                  {hit.title}
                                </p>
                                <p className="text-xs text-slate-500">
                                  {hit.categoryName}
                                </p>
                              </div>
                            </div>
                            <div className="shrink-0 text-right">
                              <p className="text-sm font-bold text-[#F05C4F]">
                                {formatBdt(hit.salePrice, settings.currencySymbol)}
                              </p>
                              {hit.regularPrice > hit.salePrice && (
                                <p className="text-xs text-slate-400 line-through">
                                  {formatBdt(
                                    hit.regularPrice,
                                    settings.currencySymbol
                                  )}
                                </p>
                              )}
                            </div>
                          </Link>
                        ))}
                        <button
                          type="button"
                          onClick={handleSearchSubmit}
                          className="w-full bg-slate-50 px-3.5 py-2 text-center text-xs font-semibold text-[#128C7E] hover:bg-slate-100"
                        >
                          View all results for &ldquo;{query}&rdquo; →
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="flex-1" />
            )}

            {/* Right Actions: Language, Wishlist, Cart, Account */}
            <div className="flex shrink-0 items-center gap-2 lg:gap-3.5">
              <LanguageSwitcher />

              {settings.showWishlistButton && (
                <Link
                  href="/my-wishlist"
                  className="relative flex h-10 w-10 items-center justify-center rounded-xl text-[#222222] transition-all duration-200 hover:bg-slate-100 hover:text-[#F05C4F] active:scale-95"
                  aria-label={t("header.wishlist")}
                >
                  <Heart className="h-5 w-5" />
                  {wishlistIds.size > 0 && (
                    <span className="absolute right-0.5 top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#128C7E] px-1 text-[10px] font-bold text-white shadow-xs">
                      {wishlistIds.size}
                    </span>
                  )}
                </Link>
              )}

              {settings.showCartButton && (
                <button
                  type="button"
                  onClick={() => setCartDrawerOpen(true)}
                  className="relative flex h-10 w-10 items-center justify-center rounded-xl text-[#222222] transition-all duration-200 hover:bg-slate-100 hover:text-[#F05C4F] active:scale-95"
                  aria-label="Open Shopping Cart"
                >
                  <ShoppingCart className="h-5 w-5" />
                  <span className="absolute -right-0.5 top-0 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#F05C4F] px-1 text-[11px] font-bold text-white shadow-xs">
                    {summary.itemCount}
                  </span>
                </button>
              )}

              {settings.showAccountButton &&
                (customer ? (
                  <Link
                    href="/account"
                    className="flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50/70 px-3.5 py-1.5 text-xs font-bold text-[#222222] transition-all duration-200 hover:border-[#128C7E] hover:bg-white hover:text-[#128C7E]"
                  >
                    <User className="h-4 w-4 text-[#128C7E]" />
                    <span className="max-w-[120px] truncate">
                      {customer.name?.trim() &&
                      !/^Customer \d{4}$/.test(customer.name.trim())
                        ? customer.name
                        : customer.phone || t("header.account")}
                    </span>
                  </Link>
                ) : (
                  <Link
                    href="/login"
                    className="flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50/70 px-3.5 py-1.5 text-xs font-bold text-[#222222] transition-colors hover:border-[#F05C4F] hover:bg-white hover:text-[#F05C4F]"
                  >
                    <User className="h-3.5 w-3.5 text-[#128C7E]" />
                    <span>{t("header.login")}</span>
                  </Link>
                ))}
            </div>
          </div>

          {/* Row 2: Main Navigation + Category Dropdown */}
          <div className="border-t border-slate-100 bg-white">
            <nav
              aria-label="Main navigation"
              className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-x-6 gap-y-1.5 px-4 py-2.5 sm:px-6 lg:gap-x-8 lg:px-8"
            >
              {/* Categories Dropdown Trigger */}
              <div
                className="relative"
                onMouseEnter={() => setCatDropdownOpen(true)}
                onMouseLeave={() => setCatDropdownOpen(false)}
              >
                <button
                  type="button"
                  onClick={() => setCatDropdownOpen((v) => !v)}
                  className="flex items-center gap-2 rounded-lg bg-slate-100/80 px-3 py-1.5 text-[16px] font-bold tracking-tight text-[#222222] transition-all duration-200 hover:bg-[#F05C4F]/10 hover:text-[#F05C4F] lg:text-[17px]"
                >
                  <Menu className="h-[18px] w-[18px] text-[#F05C4F]" />
                  <span>{t("common.categories")}</span>
                  <ChevronDown className={`h-4 w-4 transition-transform duration-200 ${catDropdownOpen ? "rotate-180" : ""}`} />
                </button>

                {catDropdownOpen && categories.length > 0 && (
                  <div className="animate-fade-up absolute left-0 top-full z-[70] w-72 overflow-hidden rounded-b-xl border border-slate-200 bg-white py-2 shadow-2xl">
                    {categories.map((cat) => (
                      <div key={cat.id} className="group relative">
                        <Link
                          href={`/categories/${cat.slug}`}
                          className="flex items-center justify-between px-4 py-2 text-sm font-medium text-[#222222] hover:bg-[#F05C4F]/10 hover:text-[#F05C4F]"
                        >
                          <span>{cat.name}</span>
                          {cat.children.length > 0 && (
                            <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                          )}
                        </Link>
                        {cat.children.length > 0 && (
                          <div className="hidden border-l border-slate-100 bg-slate-50/70 pl-6 group-hover:block">
                            {cat.children.map((sub) => (
                              <Link
                                key={sub.id}
                                href={`/categories/${sub.slug}`}
                                className="block px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-[#F05C4F]"
                              >
                                {sub.name}
                              </Link>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {headerMenus.map((item) => {
                const resolvedHref =
                  item.label.trim().toLowerCase() === "track order"
                    ? "/track-order"
                    : item.href;
                const active = pathname === resolvedHref;
                return (
                  <Link
                    key={item.id}
                    href={resolvedHref}
                    target={item.openInNewTab ? "_blank" : undefined}
                    className={`py-0.5 text-[16px] font-bold tracking-tight transition-colors hover:text-[#F05C4F] lg:text-[17px] ${
                      locale === "en" ? "capitalize" : ""
                    } ${active ? "text-[#F05C4F]" : "text-[#222222]"}`}
                  >
                    {tLabel(item.label)}
                  </Link>
                );
              })}
            </nav>
          </div>
        </div>

        {/* Mobile Header (< 768px) — Centered Larger Logo + Standard Search/Cart Bar */}
        <div className="md:hidden">
          {/* Row 1: Centered Larger Brand Logo (collapses smoothly on scroll) */}
          <div
            className={`flex items-center justify-center overflow-hidden transition-all duration-200 ${
              mobileScrolled
                ? "pointer-events-none max-h-0 border-b-0 py-0 opacity-0"
                : "max-h-24 border-b border-slate-100 py-2.5 opacity-100"
            }`}
          >
            <Link href="/" aria-label={settings.storeName}>
              <img
                src={settings.logoUrl || "/images/brand-logo.svg"}
                alt={settings.storeName}
                className="h-14 w-auto max-w-[235px] object-contain"
              />
            </Link>
          </div>

          {/* Row 2: 3-Bar Categories + Search Bar (with live results) + Cart Drawer */}
          <div className="flex items-center gap-2 px-3 py-2">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Open categories menu"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-[#222222] active:scale-95"
            >
              <Menu className="h-5 w-5" />
            </button>

            {settings.showSearchBar ? (
              <div ref={mobileSearchBoxRef} className="relative min-w-0 flex-1">
                <form
                  onSubmit={handleSearchSubmit}
                  className="flex h-10 w-full items-center overflow-hidden rounded-xl border border-[#F05C4F]/85 bg-slate-50/70 pl-3 transition-all focus-within:border-[#F05C4F] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#F05C4F]/15"
                >
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onFocus={() => hits.length > 0 && setSearchOpen(true)}
                    placeholder={typedHint || "Search products..."}
                    aria-label="Search products"
                    className="h-full min-w-0 flex-1 bg-transparent text-xs text-[#222222] placeholder:text-slate-400 focus:outline-none"
                  />
                  <button
                    type="submit"
                    aria-label="Submit search"
                    className="flex h-full w-10 shrink-0 items-center justify-center bg-[#F05C4F] text-white"
                  >
                    <Search className="h-4 w-4" />
                  </button>
                </form>

                {searchOpen && (
                  <div className="animate-fade-up absolute left-0 right-0 top-[44px] z-[60] max-h-[360px] overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-2xl">
                    {searching ? (
                      <div className="p-4 text-center text-xs text-slate-500">
                        Searching products...
                      </div>
                    ) : hits.length === 0 ? (
                      <div className="p-4 text-center text-xs text-slate-500">
                        No products matched &ldquo;{query}&rdquo;.
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-100">
                        {hits.map((hit) => (
                          <Link
                            key={hit.id}
                            href={`/product/${hit.slug}`}
                            onClick={() => setSearchOpen(false)}
                            className="flex items-center justify-between gap-2.5 px-3 py-2 hover:bg-slate-50"
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <div className="h-10 w-10 shrink-0 overflow-hidden rounded border border-slate-100 bg-white">
                                <SafeImage
                                  src={hit.primaryImageUrl}
                                  alt={hit.title}
                                  className="h-full w-full object-contain p-0.5"
                                />
                              </div>
                              <div className="min-w-0">
                                <p className="truncate text-xs font-semibold text-[#222222]">
                                  {hit.title}
                                </p>
                                <p className="text-[11px] text-slate-500">
                                  {hit.categoryName}
                                </p>
                              </div>
                            </div>
                            <span className="shrink-0 text-xs font-bold text-[#F05C4F]">
                              {formatBdt(hit.salePrice, settings.currencySymbol)}
                            </span>
                          </Link>
                        ))}
                        <button
                          type="button"
                          onClick={handleSearchSubmit}
                          className="w-full bg-slate-50 px-3 py-2 text-center text-xs font-semibold text-[#128C7E]"
                        >
                          View all results →
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="flex-1" />
            )}

            {settings.showCartButton && (
              <button
                type="button"
                onClick={() => setCartDrawerOpen(true)}
                aria-label="Open cart"
                className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#222222] hover:bg-slate-100"
              >
                <ShoppingCart className="h-5 w-5" />
                <span className="absolute right-0.5 top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#F05C4F] px-1 text-[10px] font-bold text-white">
                  {summary.itemCount}
                </span>
              </button>
            )}
          </div>

          {/* Row 3: Mobile Compact Location + Language Bar */}
          <div className="flex w-full items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/80 px-3 py-1.5 text-xs">
            <button
              type="button"
              onClick={() => setLocationModalOpen(true)}
              className="flex min-w-0 flex-1 items-center gap-1.5 text-left text-slate-700"
            >
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#128C7E]" />
              <span className="shrink-0 text-slate-500">{t("header.deliverTo")}:</span>
              <span className="truncate font-bold text-slate-900">
                {locationDisplay}
              </span>
              <span className="shrink-0 font-bold text-[#128C7E]">
                ({t("header.change")})
              </span>
            </button>
            <LanguageSwitcher compact />
          </div>
        </div>
      </header>

      {/* Mobile Slide-Over Categories Drawer (Categories Only with Images) */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-[100] flex md:hidden">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-80 max-w-[86vw] flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5">
              <div>
                <span className="text-base font-extrabold text-slate-900">
                  {t("common.categories")}
                </span>
                <p className="text-[11px] text-slate-500">
                  {t("header.browseByCategory")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label="Close categories"
                className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3">
              {categories.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-400">
                  No categories available.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {categories.map((cat) => {
                    const hasChildren = cat.children.length > 0;
                    const expanded = expandedCatIds.has(cat.id);
                    return (
                      <div
                        key={cat.id}
                        className="overflow-hidden rounded-xl border border-slate-100 bg-white"
                      >
                        <div className="flex items-center justify-between gap-2 px-2.5 py-2">
                          <Link
                            href={`/categories/${cat.slug}`}
                            onClick={() => setMobileDrawerOpen(false)}
                            className="flex min-w-0 flex-1 items-center gap-3"
                          >
                            <div className="h-10 w-10 shrink-0 overflow-hidden rounded-xl border border-slate-100 bg-slate-50 p-1">
                              <SafeImage
                                src={cat.iconUrl}
                                alt={cat.name}
                                className="h-full w-full object-contain"
                              />
                            </div>
                            <span className="truncate text-sm font-bold text-slate-800">
                              {cat.name}
                            </span>
                          </Link>

                          {hasChildren ? (
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedCatIds((prev) => {
                                  const next = new Set(prev);
                                  if (next.has(cat.id)) next.delete(cat.id);
                                  else next.add(cat.id);
                                  return next;
                                })
                              }
                              aria-label={`Toggle ${cat.name} subcategories`}
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                            >
                              <ChevronDown
                                className={`h-4 w-4 transition-transform duration-200 ${
                                  expanded ? "rotate-180 text-[#128C7E]" : ""
                                }`}
                              />
                            </button>
                          ) : (
                            <ChevronRight className="h-4 w-4 shrink-0 text-slate-300" />
                          )}
                        </div>

                        {hasChildren && expanded && (
                          <div className="space-y-1 border-t border-slate-100 bg-slate-50/70 px-3 py-2 pl-14">
                            {cat.children.map((sub) => (
                              <Link
                                key={sub.id}
                                href={`/categories/${sub.slug}`}
                                onClick={() => setMobileDrawerOpen(false)}
                                className="block rounded-lg px-2 py-1.5 text-xs font-semibold text-slate-600 hover:bg-white hover:text-[#F05C4F]"
                              >
                                {sub.name}
                              </Link>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </aside>
        </div>
      )}
      <LocationPickerModal />
      <CartDrawer />
    </>
  );
}
