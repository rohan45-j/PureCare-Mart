"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Grid, Home, MessageCircle, User } from "lucide-react";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { ScrollToTopButton } from "@/components/ui/ScrollToTopButton";
import { useStorefront } from "./StorefrontProviders";

export function MobileBottomNavAndChat({
  supportPhone,
  whatsappNumber,
}: {
  supportPhone: string;
  whatsappNumber?: string | null;
}) {
  const pathname = usePathname();
  const { customer } = useStorefront();
  const { t } = useLocale();

  // Hide floating widgets when the footer is in view so they never overlap it.
  const [footerVisible, setFooterVisible] = useState(false);
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const footer = document.querySelector("footer");
    if (!footer) return;
    const observer = new IntersectionObserver(
      ([entry]) => setFooterVisible(entry.isIntersecting),
      { threshold: 0 }
    );
    observer.observe(footer);
    return () => observer.disconnect();
  }, []);

  const chatTarget = whatsappNumber
    ? `https://wa.me/${whatsappNumber.replace(/[^0-9+]/g, "")}`
    : `tel:${supportPhone}`;

  const isCheckout = pathname === "/checkout";

  return (
    <>
      {/* Global Back-to-Top Arrow */}
      <ScrollToTopButton
        forceHidden={footerVisible}
        bottomOffsetClass="bottom-[72px] right-4 md:bottom-[82px] md:right-5"
      />

      {/* Desktop/Tablet Floating Support FAB */}
      <a
        href={chatTarget}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Customer support chat"
        className={`fixed bottom-6 right-5 z-40 hidden h-12 w-12 items-center justify-center rounded-full bg-[#F05C4F] text-white shadow-lg transition-all duration-200 hover:-translate-y-0.5 hover:scale-105 hover:shadow-xl active:scale-95 md:flex ${
          footerVisible
            ? "pointer-events-none translate-y-3 opacity-0"
            : "pointer-events-auto translate-y-0 opacity-100"
        }`}
      >
        <MessageCircle className="h-6 w-6" />
      </a>

      {/* Mobile Fixed 4-Tab Bottom Navigation (hidden on checkout for sticky Confirm Order bar) */}
      {!isCheckout && (
        <nav
          aria-label="Mobile bottom navigation"
          className="fixed bottom-0 left-0 right-0 z-40 grid grid-cols-4 border-t border-slate-200/90 bg-white/95 py-1.5 backdrop-blur-md shadow-[0_-4px_16px_rgba(15,23,42,0.06)] md:hidden"
        >
        <Link
          href="/"
          className={`mx-auto flex flex-col items-center justify-center gap-0.5 rounded-xl px-3 py-1 text-[11px] font-semibold transition-all duration-150 active:scale-95 ${
            pathname === "/" ? "bg-[#F05C4F]/10 text-[#F05C4F]" : "text-slate-600"
          }`}
        >
          <Home className="h-5 w-5" />
          <span>{t("mobileNav.home")}</span>
        </Link>

        <Link
          href="/categories"
          className={`mx-auto flex flex-col items-center justify-center gap-0.5 rounded-xl px-3 py-1 text-[11px] font-semibold transition-all duration-150 active:scale-95 ${
            pathname.startsWith("/categories")
              ? "bg-[#F05C4F]/10 text-[#F05C4F]"
              : "text-slate-600"
          }`}
        >
          <Grid className="h-5 w-5" />
          <span>{t("mobileNav.categories")}</span>
        </Link>

        <a
          href={chatTarget}
          target="_blank"
          rel="noopener noreferrer"
          className="mx-auto flex flex-col items-center justify-center gap-0.5 rounded-xl px-3 py-1 text-[11px] font-semibold text-slate-600 transition-all duration-150 active:scale-95"
        >
          <MessageCircle className="h-5 w-5" />
          <span>{t("mobileNav.chat")}</span>
        </a>

        <Link
          href={customer ? "/account" : "/login"}
          className={`mx-auto flex flex-col items-center justify-center gap-0.5 rounded-xl px-3 py-1 text-[11px] font-semibold transition-all duration-150 active:scale-95 ${
            pathname.startsWith("/account") || pathname === "/login"
              ? "bg-[#F05C4F]/10 text-[#F05C4F]"
              : "text-slate-600"
          }`}
        >
          <User className="h-5 w-5" />
          <span>{customer ? t("mobileNav.account") : t("mobileNav.login")}</span>
        </Link>
      </nav>
      )}
    </>
  );
}
