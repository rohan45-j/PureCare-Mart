"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Award,
  BarChart3,
  Bell,
  ChevronDown,
  ChevronRight,
  CreditCard,
  ExternalLink,
  FileText,
  FolderTree,
  Image as ImageIcon,
  LayoutDashboard,
  LayoutTemplate,
  ListTree,
  LogOut,
  Menu,
  MessageSquare,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  Shield,
  ShoppingBag,
  Ticket,
  Truck,
  UserCog,
  Users,
  Warehouse,
  X,
} from "lucide-react";
import { PERMISSIONS } from "@/lib/constants/permissions";
import type { TranslationKey } from "@/lib/i18n/dictionaries";
import { formatBdt } from "@/lib/utils/format";
import { LanguageSwitcher } from "@/components/i18n/LanguageSwitcher";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { ScrollToTopButton } from "@/components/ui/ScrollToTopButton";
import { useAdmin } from "./AdminProviders";

interface NavItem {
  labelKey: TranslationKey;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  permission: string;
}

interface NavGroup {
  titleKey: TranslationKey;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    titleKey: "admin.group.overview",
    items: [
      {
        labelKey: "admin.nav.dashboard",
        href: "/admin",
        icon: LayoutDashboard,
        permission: PERMISSIONS.ANALYTICS_READ,
      },
      {
        labelKey: "admin.nav.reports",
        href: "/admin/reports",
        icon: BarChart3,
        permission: PERMISSIONS.REPORTS_READ,
      },
    ],
  },
  {
    titleKey: "admin.group.catalog",
    items: [
      {
        labelKey: "admin.nav.products",
        href: "/admin/products",
        icon: Package,
        permission: PERMISSIONS.PRODUCTS_READ,
      },
      {
        labelKey: "admin.nav.categories",
        href: "/admin/categories",
        icon: FolderTree,
        permission: PERMISSIONS.CATEGORIES_READ,
      },
      {
        labelKey: "admin.nav.brands",
        href: "/admin/brands",
        icon: Award,
        permission: PERMISSIONS.BRANDS_READ,
      },
      {
        labelKey: "admin.nav.inventory",
        href: "/admin/inventory",
        icon: Warehouse,
        permission: PERMISSIONS.INVENTORY_READ,
      },
    ],
  },
  {
    titleKey: "admin.group.sales",
    items: [
      {
        labelKey: "admin.nav.orders",
        href: "/admin/orders",
        icon: ShoppingBag,
        permission: PERMISSIONS.ORDERS_READ,
      },
      {
        labelKey: "admin.nav.customers",
        href: "/admin/customers",
        icon: Users,
        permission: PERMISSIONS.CUSTOMERS_READ,
      },
      {
        labelKey: "admin.nav.coupons",
        href: "/admin/coupons",
        icon: Ticket,
        permission: PERMISSIONS.COUPONS_READ,
      },
      {
        labelKey: "admin.nav.payments",
        href: "/admin/payments",
        icon: CreditCard,
        permission: PERMISSIONS.PAYMENTS_READ,
      },
      {
        labelKey: "admin.nav.shipping",
        href: "/admin/shipping",
        icon: Truck,
        permission: PERMISSIONS.SHIPPING_READ,
      },
    ],
  },
  {
    titleKey: "admin.group.cms",
    items: [
      {
        labelKey: "admin.nav.homepage",
        href: "/admin/homepage",
        icon: LayoutTemplate,
        permission: PERMISSIONS.CMS_READ,
      },
      {
        labelKey: "admin.nav.banners",
        href: "/admin/banners",
        icon: ImageIcon,
        permission: PERMISSIONS.CMS_READ,
      },
      {
        labelKey: "admin.nav.menus",
        href: "/admin/menus",
        icon: ListTree,
        permission: PERMISSIONS.CMS_READ,
      },
      {
        labelKey: "admin.nav.pages",
        href: "/admin/pages",
        icon: FileText,
        permission: PERMISSIONS.CMS_READ,
      },
      {
        labelKey: "admin.nav.reviews",
        href: "/admin/reviews",
        icon: MessageSquare,
        permission: PERMISSIONS.REVIEWS_READ,
      },
    ],
  },
  {
    titleKey: "admin.group.access",
    items: [
      {
        labelKey: "admin.nav.users",
        href: "/admin/users",
        icon: UserCog,
        permission: PERMISSIONS.USERS_READ,
      },
      {
        labelKey: "admin.nav.roles",
        href: "/admin/roles",
        icon: Shield,
        permission: PERMISSIONS.ROLES_READ,
      },
      {
        labelKey: "admin.nav.settings",
        href: "/admin/settings",
        icon: Settings,
        permission: PERMISSIONS.SETTINGS_READ,
      },
    ],
  },
];

interface NotificationDto {
  id: string;
  type: string;
  title: string;
  message: string;
  targetUrl: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface AdminBrandSettings {
  storeName: string;
  logoUrl: string | null;
  faviconUrl: string | null;
}

export function AdminShell({
  children,
  brand = {
    storeName: "PureCare Mart",
    logoUrl: "/images/brand-logo.svg",
    faviconUrl: null,
  },
}: {
  children: React.ReactNode;
  brand?: AdminBrandSettings;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { admin, hasPermission } = useAdmin();
  const { t } = useLocale();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const [notifications, setNotifications] = useState<NotificationDto[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const [searchQuery, setSearchQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchResults, setSearchResults] = useState<{
    products: Array<{ id: string; title: string; baseSalePrice: string | number }>;
    orders: Array<{
      id: string;
      orderNumber: string;
      customerName: string;
      orderStatus: string;
    }>;
    customers: Array<{ id: string; name: string; phone: string }>;
  }>({ products: [], orders: [], customers: [] });

  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

  const searchRef = useRef<HTMLDivElement>(null);
  const mainScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMobileOpen(false);
    setNotifOpen(false);
    setProfileOpen(false);
    setSearchOpen(false);
    setMobileSearchOpen(false);
  }, [pathname]);

  useEffect(() => {
    fetch("/api/admin/notifications", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json?.success && json.data) {
          setNotifications(json.data.items ?? []);
          setUnreadCount(json.data.unreadCount ?? 0);
        }
      })
      .catch(() => {});
  }, [pathname]);

  useEffect(() => {
    function onOutside(e: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    }
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      setSearchResults({ products: [], orders: [], customers: [] });
      return;
    }
    const timer = setTimeout(async () => {
      const res = await fetch(
        `/api/admin/search?q=${encodeURIComponent(q)}`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          setSearchResults(json.data);
          setSearchOpen(true);
        }
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  async function markAllNotificationsRead() {
    await fetch("/api/admin/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAll: true }),
    });
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
  }

  async function handleLogout() {
    await fetch("/api/auth/admin/logout", { method: "POST" });
    router.push("/admin/login");
  }

  // Filter navigation items strictly by RBAC permissions
  const visibleGroups = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => hasPermission(item.permission)),
  })).filter((group) => group.items.length > 0);

  const allNavItems = NAV_GROUPS.flatMap((g) => g.items);
  const segments = pathname.split("/").filter(Boolean);
  const breadcrumbs = segments.map((seg, idx) => {
    const href = "/" + segments.slice(0, idx + 1).join("/");
    const matched = allNavItems.find((item) => item.href === href);
    return {
      label: matched
        ? t(matched.labelKey)
        : seg === "admin"
          ? t("admin.nav.dashboard")
          : seg.replace(/-/g, " "),
      href,
    };
  });

  const sidebarBody = (isCollapsed: boolean) => (
    <div className="flex h-full min-h-0 flex-col bg-slate-900 text-slate-100">
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-800 px-3.5">
        <Link href="/admin" className="flex min-w-0 items-center gap-2.5 overflow-hidden">
          {isCollapsed ? (
            <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white p-1 shadow-xs">
              <img
                src={brand.faviconUrl || brand.logoUrl || "/images/default-favicon.svg"}
                alt={brand.storeName}
                className="h-full w-full object-contain"
              />
            </span>
          ) : (
            <div className="min-w-0">
              <div className="inline-flex max-w-full items-center rounded-lg bg-white px-2.5 py-1 shadow-xs">
                <img
                  src={brand.logoUrl || "/images/brand-logo.svg"}
                  alt={brand.storeName}
                  className="h-6 w-auto max-w-[140px] object-contain"
                />
              </div>
              <p className="mt-0.5 truncate text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Admin • {admin.roleName}
              </p>
            </div>
          )}
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="text-slate-400 hover:text-white lg:hidden"
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-3 py-4 [scrollbar-color:#475569_#0f172a] [scrollbar-width:thin]">
        {visibleGroups.map((group) => (
          <div key={group.titleKey}>
            {!isCollapsed && (
              <p className="mb-1.5 px-2.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                {t(group.titleKey)}
              </p>
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active =
                  item.href === "/admin"
                    ? pathname === "/admin"
                    : pathname.startsWith(item.href);
                const labelText = t(item.labelKey);

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={isCollapsed ? labelText : undefined}
                    className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-all duration-150 ${
                      active
                        ? "bg-[#F05C4F] text-white shadow-sm"
                        : "text-slate-300 hover:translate-x-0.5 hover:bg-slate-800/90 hover:text-white"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {!isCollapsed && (
                      <span className="truncate">{labelText}</span>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
    </div>
  );

  return (
    <div className="flex min-h-screen w-full overflow-x-hidden bg-[#F8FAFC] text-slate-900 lg:h-dvh lg:overflow-hidden">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden shrink-0 transition-all duration-200 lg:block lg:h-full ${
          collapsed ? "w-[74px]" : "w-[228px] xl:w-[256px]"
        }`}
      >
        <div className="h-full">{sidebarBody(collapsed)}</div>
      </aside>

      {/* Mobile & Tablet Slide-Over Sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-[110] flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/60"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 h-full w-64 shadow-2xl">
            {sidebarBody(false)}
          </aside>
        </div>
      )}

      {/* Main Content Column */}
      <div
        ref={mainScrollRef}
        className="flex min-w-0 flex-1 flex-col overflow-x-hidden lg:h-full lg:overflow-y-auto"
      >
        {/* Sticky Top Navigation Bar */}
        <header className="sticky top-0 z-40 flex h-16 w-full shrink-0 items-center justify-between gap-2 border-b border-slate-200/90 bg-white/95 px-3 backdrop-blur-md sm:gap-3 sm:px-4 lg:px-5">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open sidebar"
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              aria-label="Toggle sidebar width"
              className="hidden rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 lg:block"
            >
              {collapsed ? (
                <PanelLeftOpen className="h-5 w-5" />
              ) : (
                <PanelLeftClose className="h-5 w-5" />
              )}
            </button>

            <span className="truncate text-sm font-bold capitalize text-slate-900 sm:hidden">
              {breadcrumbs[breadcrumbs.length - 1]?.label ?? "Dashboard"}
            </span>

            {/* Breadcrumbs */}
            <nav
              aria-label="Admin Breadcrumbs"
              className="hidden min-w-0 items-center gap-1.5 overflow-hidden text-xs font-medium capitalize text-slate-500 sm:flex"
            >
              {breadcrumbs.map((b, idx) => (
                <React.Fragment key={b.href}>
                  {idx > 0 && <ChevronRight className="h-3.5 w-3.5" />}
                  <Link
                    href={b.href}
                    className={
                      idx === breadcrumbs.length - 1
                        ? "font-bold text-slate-900"
                        : "hover:text-[#F05C4F]"
                    }
                  >
                    {b.label}
                  </Link>
                </React.Fragment>
              ))}
            </nav>
          </div>

          {/* Global Search + Language + Notifications + Profile */}
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <LanguageSwitcher compact />
            <button
              type="button"
              onClick={() => setMobileSearchOpen((s) => !s)}
              aria-label="Toggle search"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 md:hidden"
            >
              <Search className="h-4 w-4" />
            </button>

            <div ref={searchRef} className="relative hidden w-48 md:block lg:w-52 xl:w-72">
              <div className="flex h-9 items-center rounded-xl border border-slate-200 bg-slate-50 px-3 transition-all duration-200 focus-within:border-[#128C7E] focus-within:bg-white focus-within:ring-4 focus-within:ring-[#128C7E]/10">
                <Search className="mr-2 h-4 w-4 text-slate-400" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onFocus={() => searchQuery.length >= 2 && setSearchOpen(true)}
                  placeholder={t("admin.searchPlaceholder")}
                  className="w-full bg-transparent text-xs focus:outline-none"
                />
              </div>

              {searchOpen && (
                <div className="animate-fade-up absolute right-0 top-11 z-50 w-[min(24rem,calc(100vw-1.5rem))] rounded-xl border border-slate-200 bg-white p-2 shadow-2xl">
                  {searchResults.orders.length === 0 &&
                  searchResults.products.length === 0 &&
                  searchResults.customers.length === 0 ? (
                    <p className="p-3 text-center text-xs text-slate-500">
                      {t("admin.noSearchMatches")}
                    </p>
                  ) : (
                    <div className="max-h-80 space-y-2 overflow-y-auto text-xs">
                      {searchResults.orders.length > 0 && (
                        <div>
                          <p className="px-2 py-1 font-bold uppercase text-slate-400">
                            Orders
                          </p>
                          {searchResults.orders.map((o) => (
                            <Link
                              key={o.id}
                              href={`/admin/orders?q=${encodeURIComponent(o.orderNumber)}`}
                              className="flex items-center justify-between rounded px-2 py-1.5 hover:bg-slate-50"
                            >
                              <span className="font-bold text-[#F05C4F]">
                                {o.orderNumber}
                              </span>
                              <span className="text-slate-600">
                                {o.customerName} • {o.orderStatus}
                              </span>
                            </Link>
                          ))}
                        </div>
                      )}
                      {searchResults.products.length > 0 && (
                        <div>
                          <p className="px-2 py-1 font-bold uppercase text-slate-400">
                            Products
                          </p>
                          {searchResults.products.map((p) => (
                            <Link
                              key={p.id}
                              href={`/admin/products?q=${encodeURIComponent(p.title)}`}
                              className="flex items-center justify-between rounded px-2 py-1.5 hover:bg-slate-50"
                            >
                              <span className="truncate font-semibold text-slate-800">
                                {p.title}
                              </span>
                              <span className="ml-2 shrink-0 font-bold text-[#128C7E]">
                                {formatBdt(p.baseSalePrice)}
                              </span>
                            </Link>
                          ))}
                        </div>
                      )}
                      {searchResults.customers.length > 0 && (
                        <div>
                          <p className="px-2 py-1 font-bold uppercase text-slate-400">
                            Customers
                          </p>
                          {searchResults.customers.map((c) => (
                            <Link
                              key={c.id}
                              href={`/admin/customers?q=${encodeURIComponent(c.phone)}`}
                              className="flex items-center justify-between rounded px-2 py-1.5 hover:bg-slate-50"
                            >
                              <span className="font-semibold text-slate-800">
                                {c.name}
                              </span>
                              <span className="text-slate-500">{c.phone}</span>
                            </Link>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Notification Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((o) => !o);
                  setProfileOpen(false);
                }}
                aria-label="Notifications"
                className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#F05C4F] px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="fixed right-3 top-[68px] z-50 w-[min(20rem,calc(100vw-1.5rem))] rounded-xl border border-slate-200 bg-white shadow-xl sm:absolute sm:right-0 sm:top-11">
                  <div className="flex items-center justify-between border-b px-3.5 py-2.5">
                    <span className="text-xs font-bold text-slate-800">
                      {t("admin.notifications")} ({unreadCount} {t("admin.unread")})
                    </span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllNotificationsRead}
                        className="text-[11px] font-semibold text-[#128C7E] hover:underline"
                      >
                        {t("admin.markAllRead")}
                      </button>
                    )}
                  </div>
                  <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <p className="p-4 text-center text-xs text-slate-500">
                        {t("admin.noNotifications")}
                      </p>
                    ) : (
                      notifications.map((n) => (
                        <Link
                          key={n.id}
                          href={n.targetUrl || "/admin"}
                          onClick={() => setNotifOpen(false)}
                          className={`block px-3.5 py-2.5 text-xs hover:bg-slate-50 ${
                            n.isRead ? "opacity-70" : "bg-[#FEF2F2]/40"
                          }`}
                        >
                          <p className="font-bold text-slate-800">{n.title}</p>
                          <p className="mt-0.5 text-slate-600">{n.message}</p>
                        </Link>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Profile Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((o) => !o);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#128C7E] text-[11px] font-bold text-white">
                  {admin.name.slice(0, 1).toUpperCase()}
                </span>
                <span className="hidden max-w-[110px] truncate sm:inline">
                  {admin.name}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              </button>

              {profileOpen && (
                <div className="absolute right-0 top-11 z-50 w-[min(14rem,calc(100vw-1.5rem))] rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl">
                  <div className="border-b border-slate-100 px-3 py-2">
                    <p className="truncate text-xs font-bold text-slate-900">
                      {admin.name}
                    </p>
                    <p className="truncate text-[11px] text-slate-500">
                      {admin.email}
                    </p>
                    <span className="mt-1 inline-block rounded bg-[#E6F4F1] px-2 py-0.5 text-[10px] font-bold text-[#128C7E]">
                      {admin.roleName}
                    </span>
                  </div>
                  <Link
                    href="/"
                    target="_blank"
                    className="mt-1 flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>{t("admin.viewStore")}</span>
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>{t("admin.logout")}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Mobile Collapsible Search Strip */}
        {mobileSearchOpen && (
          <div className="border-b border-slate-200 bg-white px-3 py-2.5 md:hidden">
            <div className="flex h-9 items-center rounded-lg border border-slate-200 bg-slate-50 px-3">
              <Search className="mr-2 h-4 w-4 shrink-0 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t("admin.searchPlaceholder")}
                className="w-full bg-transparent text-xs focus:outline-none"
              />
            </div>
            {searchQuery.trim().length >= 2 && (
              <div className="mt-2 max-h-60 space-y-1.5 overflow-y-auto text-xs">
                {searchResults.orders.map((o) => (
                  <Link
                    key={o.id}
                    href={`/admin/orders?q=${encodeURIComponent(o.orderNumber)}`}
                    className="flex items-center justify-between rounded bg-slate-50 px-2.5 py-1.5"
                  >
                    <span className="font-bold text-[#F05C4F]">{o.orderNumber}</span>
                    <span className="text-slate-600">{o.customerName}</span>
                  </Link>
                ))}
                {searchResults.products.map((p) => (
                  <Link
                    key={p.id}
                    href={`/admin/products?q=${encodeURIComponent(p.title)}`}
                    className="flex items-center justify-between rounded bg-slate-50 px-2.5 py-1.5"
                  >
                    <span className="truncate font-semibold">{p.title}</span>
                    <span className="ml-2 shrink-0 font-bold text-[#128C7E]">
                      {formatBdt(p.baseSalePrice)}
                    </span>
                  </Link>
                ))}
                {searchResults.customers.map((c) => (
                  <Link
                    key={c.id}
                    href={`/admin/customers?q=${encodeURIComponent(c.phone)}`}
                    className="flex items-center justify-between rounded bg-slate-50 px-2.5 py-1.5"
                  >
                    <span className="font-semibold">{c.name}</span>
                    <span className="text-slate-500">{c.phone}</span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Main Workspace */}
        <main className="min-w-0 w-full flex-1 p-3 sm:p-4 lg:p-6">{children}</main>
        <ScrollToTopButton
          containerRef={mainScrollRef}
          bottomOffsetClass="bottom-5 right-5"
        />
      </div>
    </div>
  );
}
