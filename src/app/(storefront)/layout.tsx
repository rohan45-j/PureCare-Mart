import React from "react";
import type { Metadata } from "next";
import { listPublicCategories } from "@/services/catalog.service";
import { getPublicStoreBootstrap } from "@/services/cms.service";
import { MobileBottomNavAndChat } from "@/components/storefront/MobileBottomNav";
import { StorefrontFooter } from "@/components/storefront/StorefrontFooter";
import {
  StorefrontHeader,
  type CategoryNavNode,
  type NavMenuNode,
  type PublicSettingsDto,
} from "@/components/storefront/StorefrontHeader";
import { StorefrontProviders } from "@/components/storefront/StorefrontProviders";

export const dynamic = "force-dynamic";

const DEFAULT_SETTINGS: PublicSettingsDto = {
  storeName: "PureCare Mart",
  tagline: "Trusted Online Baby & Family Care Essentials Store.",
  logoUrl: "/images/brand-logo.svg",
  faviconUrl: null,
  supportEmail: "support@purecaremart.example",
  supportPhone: "+8801600000000",
  whatsappNumber: null,
  address: "Dhaka, Bangladesh",
  currencySymbol: "৳",
  primaryColor: "#F05C4F",
  secondaryColor: "#128C7E",
  fontFamily: "Plus Jakarta Sans",
  announcementText: null,
  announcementActive: false,
  showSearchBar: true,
  showWishlistButton: true,
  showCartButton: true,
  showAccountButton: true,
  showNewsletter: true,
  newsletterTitle: "Subscribe for Flash Deals & Baby Care Offers",
  newsletterSubtitle:
    "Get instant updates on restocks, combo discounts, and exclusive promo codes.",
  footerQuickTitle: "Quick Links",
  footerUsefulTitle: "Useful Links",
  footerCopyright: null,
  socialLinks: null,
};

export async function generateMetadata(): Promise<Metadata> {
  try {
    const bootstrap = await getPublicStoreBootstrap();
    const s = bootstrap.settings;
    if (!s) return {};
    const iconUrl = s.faviconUrl || "/images/default-favicon.svg";
    return {
      title: s.seoTitle || `${s.storeName} — ${s.tagline}`,
      description: s.seoDescription || s.tagline,
      icons: {
        icon: iconUrl,
        shortcut: iconUrl,
        apple: iconUrl,
      },
    };
  } catch {
    return {};
  }
}

export default async function StorefrontLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  let settings = DEFAULT_SETTINGS;
  let headerMenus: NavMenuNode[] = [
    { id: "h1", label: "Home", href: "/", openInNewTab: false },
    { id: "h2", label: "Products", href: "/products", openInNewTab: false },
    { id: "h3", label: "About", href: "/about", openInNewTab: false },
    { id: "h4", label: "Contact", href: "/contact", openInNewTab: false },
  ];
  let quickLinks: NavMenuNode[] = [
    { id: "q1", label: "About Us", href: "/about", openInNewTab: false },
    { id: "q2", label: "Contact Us", href: "/contact", openInNewTab: false },
    { id: "q3", label: "Privacy Policy", href: "/privacy-policy", openInNewTab: false },
    { id: "q4", label: "Terms & Conditions", href: "/terms", openInNewTab: false },
  ];
  let usefulLinks: NavMenuNode[] = [
    { id: "u1", label: "All Products", href: "/products", openInNewTab: false },
    { id: "u2", label: "Cart", href: "/cart", openInNewTab: false },
    { id: "u3", label: "My Account", href: "/account", openInNewTab: false },
    { id: "u4", label: "Order History", href: "/account/orders", openInNewTab: false },
  ];
  let categories: CategoryNavNode[] = [];
  let cardTheme: Record<string, string> = {};

  try {
    const [bootstrap, cats] = await Promise.all([
      getPublicStoreBootstrap(),
      listPublicCategories(),
    ]);

    if (bootstrap.settings) {
      const s = bootstrap.settings;
      const hc = (s.homepageConfig as Record<string, unknown> | null) ?? null;
      if (hc?.cardTheme && typeof hc.cardTheme === "object") {
        cardTheme = hc.cardTheme as Record<string, string>;
      }
      settings = {
        storeName: s.storeName,
        tagline: s.tagline,
        logoUrl: s.logoUrl,
        faviconUrl: s.faviconUrl,
        supportEmail: s.supportEmail,
        supportPhone: s.supportPhone,
        whatsappNumber: s.whatsappNumber,
        address: s.address,
        currencySymbol: s.currencySymbol,
        primaryColor: s.primaryColor,
        secondaryColor: s.secondaryColor,
        fontFamily: s.fontFamily,
        announcementText: s.announcementText,
        announcementActive: s.announcementActive,
        showSearchBar: s.showSearchBar,
        showWishlistButton: s.showWishlistButton,
        showCartButton: s.showCartButton,
        showAccountButton: s.showAccountButton,
        showNewsletter: s.showNewsletter,
        newsletterTitle: s.newsletterTitle,
        newsletterSubtitle: s.newsletterSubtitle,
        footerQuickTitle: s.footerQuickTitle,
        footerUsefulTitle: s.footerUsefulTitle,
        footerCopyright: s.footerCopyright,
        socialLinks: (s.socialLinks as Record<string, string> | null) ?? null,
      };
    }

    if (bootstrap.menus.header.length > 0) headerMenus = bootstrap.menus.header;
    if (bootstrap.menus.footerQuick.length > 0) {
      quickLinks = bootstrap.menus.footerQuick;
    }
    if (bootstrap.menus.footerUseful.length > 0) {
      usefulLinks = bootstrap.menus.footerUseful;
    }

    categories = cats.map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      iconUrl: c.iconUrl,
      children: c.children.map((sub) => ({
        id: sub.id,
        name: sub.name,
        slug: sub.slug,
      })),
    }));
  } catch (err) {
    console.error("[STOREFRONT_LAYOUT_DB_ERROR]", err);
  }

  return (
    <StorefrontProviders>
      <div
        className="flex min-h-screen flex-col bg-white md:bg-white"
        style={
          {
            "--shop-primary": settings.primaryColor || "#F05C4F",
            "--shop-secondary": settings.secondaryColor || "#128C7E",
            "--shop-card-bg": cardTheme.cardBgColor || "#FFFFFF",
            "--shop-card-border": cardTheme.cardBorderColor || "#EBEBEB",
            "--shop-card-hover-border":
              cardTheme.cardHoverBorderColor || settings.primaryColor || "#F05C4F",
            "--shop-cart-btn":
              cardTheme.cartBtnColor || settings.primaryColor || "#F05C4F",
            "--shop-order-btn":
              cardTheme.orderBtnColor || settings.secondaryColor || "#128C7E",
            "--shop-heart-color":
              cardTheme.heartColor || settings.secondaryColor || "#128C7E",
            "--shop-heart-active":
              cardTheme.heartActiveColor || settings.primaryColor || "#F05C4F",
            "--shop-offer-badge":
              cardTheme.offerBadgeColor || settings.secondaryColor || "#128C7E",
            fontFamily: settings.fontFamily
              ? `"${settings.fontFamily}", var(--font-sans), system-ui, sans-serif`
              : undefined,
          } as React.CSSProperties
        }
      >
        <StorefrontHeader
          settings={settings}
          headerMenus={headerMenus}
          categories={categories}
        />
        <main className="flex-1">{children}</main>
        <StorefrontFooter
          settings={settings}
          quickLinks={quickLinks}
          usefulLinks={usefulLinks}
        />
        <MobileBottomNavAndChat
          supportPhone={settings.supportPhone}
          whatsappNumber={settings.whatsappNumber}
        />
      </div>
    </StorefrontProviders>
  );
}
