"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Heart, Mail, RotateCcw, Save, Scale, Send, ShoppingCart, Star } from "lucide-react";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { AccessDeniedCard } from "@/components/admin/AccessDeniedCard";
import { AdminImageUpload } from "@/components/admin/AdminImageUpload";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { useAdmin } from "@/components/admin/AdminProviders";
import { useLocale } from "@/components/i18n/LocaleProvider";

export default function AdminSettingsPage() {
  const router = useRouter();
  const { hasPermission, notify } = useAdmin();
  const { locale, t } = useLocale();
  const canRead = hasPermission(PERMISSIONS.SETTINGS_READ);
  const canWrite = hasPermission(PERMISSIONS.SETTINGS_WRITE);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [storeName, setStoreName] = useState("");
  const [tagline, setTagline] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [faviconUrl, setFaviconUrl] = useState("");
  const [supportEmail, setSupportEmail] = useState("");
  const [supportPhone, setSupportPhone] = useState("");
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [address, setAddress] = useState("");
  const [currencyCode, setCurrencyCode] = useState("BDT");
  const [currencySymbol, setCurrencySymbol] = useState("৳");
  const [primaryColor, setPrimaryColor] = useState("#F05C4F");
  const [secondaryColor, setSecondaryColor] = useState("#128C7E");
  const [fontFamily, setFontFamily] = useState("Plus Jakarta Sans");

  const [cardBgColor, setCardBgColor] = useState("#FFFFFF");
  const [cardBorderColor, setCardBorderColor] = useState("#EBEBEB");
  const [cardHoverBorderColor, setCardHoverBorderColor] = useState("#F05C4F");
  const [cartBtnColor, setCartBtnColor] = useState("#F05C4F");
  const [orderBtnColor, setOrderBtnColor] = useState("#128C7E");
  const [heartColor, setHeartColor] = useState("#128C7E");
  const [heartActiveColor, setHeartActiveColor] = useState("#F05C4F");
  const [offerBadgeColor, setOfferBadgeColor] = useState("#128C7E");
  const [previewHovered, setPreviewHovered] = useState(false);

  const [announcementText, setAnnouncementText] = useState("");
  const [announcementActive, setAnnouncementActive] = useState(false);
  const [showSearchBar, setShowSearchBar] = useState(true);
  const [showWishlistButton, setShowWishlistButton] = useState(true);
  const [showCartButton, setShowCartButton] = useState(true);
  const [showAccountButton, setShowAccountButton] = useState(true);

  const [showNewsletter, setShowNewsletter] = useState(true);
  const [newsletterTitle, setNewsletterTitle] = useState("");
  const [newsletterSubtitle, setNewsletterSubtitle] = useState("");
  const [footerQuickTitle, setFooterQuickTitle] = useState("Quick Links");
  const [footerUsefulTitle, setFooterUsefulTitle] = useState("Useful Links");
  const [footerCopyright, setFooterCopyright] = useState("");

  const [seoTitle, setSeoTitle] = useState("");
  const [seoDescription, setSeoDescription] = useState("");
  const [facebook, setFacebook] = useState("");
  const [instagram, setInstagram] = useState("");
  const [youtube, setYoutube] = useState("");

  // Email & SMTP Config
  const [emailProvider, setEmailProvider] = useState<"smtp" | "resend" | "console">("console");
  const [smtpFromName, setSmtpFromName] = useState("PureCare Mart");
  const [smtpFromEmail, setSmtpFromEmail] = useState("");
  const [smtpHost, setSmtpHost] = useState("");
  const [smtpPort, setSmtpPort] = useState("587");
  const [smtpSecure, setSmtpSecure] = useState(false);
  const [smtpUser, setSmtpUser] = useState("");
  const [smtpPass, setSmtpPass] = useState("");
  const [hasSmtpPassword, setHasSmtpPassword] = useState(false);
  const [testEmailTo, setTestEmailTo] = useState("");
  const [testingEmail, setTestingEmail] = useState(false);

  useEffect(() => {
    if (!canRead) return;
    fetch("/api/admin/settings", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        const s = json?.data;
        if (!s) return;
        setStoreName(s.storeName ?? "");
        setTagline(s.tagline ?? "");
        setLogoUrl(s.logoUrl ?? "");
        setFaviconUrl(s.faviconUrl ?? "");
        setSupportEmail(s.supportEmail ?? "");
        setSupportPhone(s.supportPhone ?? "");
        setWhatsappNumber(s.whatsappNumber ?? "");
        setAddress(s.address ?? "");
        setCurrencyCode(s.currencyCode ?? "BDT");
        setCurrencySymbol(s.currencySymbol ?? "৳");
        setPrimaryColor(s.primaryColor ?? "#F05C4F");
        setSecondaryColor(s.secondaryColor ?? "#128C7E");
        setFontFamily(s.fontFamily ?? "Plus Jakarta Sans");
        setAnnouncementText(s.announcementText ?? "");
        setAnnouncementActive(Boolean(s.announcementActive));
        setShowSearchBar(s.showSearchBar !== false);
        setShowWishlistButton(s.showWishlistButton !== false);
        setShowCartButton(s.showCartButton !== false);
        setShowAccountButton(s.showAccountButton !== false);
        setShowNewsletter(s.showNewsletter !== false);
        setNewsletterTitle(s.newsletterTitle ?? "");
        setNewsletterSubtitle(s.newsletterSubtitle ?? "");
        setFooterQuickTitle(s.footerQuickTitle ?? "Quick Links");
        setFooterUsefulTitle(s.footerUsefulTitle ?? "Useful Links");
        setFooterCopyright(s.footerCopyright ?? "");
        setSeoTitle(s.seoTitle ?? "");
        setSeoDescription(s.seoDescription ?? "");
        const ct =
          ((s.homepageConfig as Record<string, unknown> | null)?.cardTheme as
            | Record<string, string>
            | undefined) ?? {};
        setCardBgColor(ct.cardBgColor ?? "#FFFFFF");
        setCardBorderColor(ct.cardBorderColor ?? "#EBEBEB");
        setCardHoverBorderColor(ct.cardHoverBorderColor ?? s.primaryColor ?? "#F05C4F");
        setCartBtnColor(ct.cartBtnColor ?? s.primaryColor ?? "#F05C4F");
        setOrderBtnColor(ct.orderBtnColor ?? s.secondaryColor ?? "#128C7E");
        setHeartColor(ct.heartColor ?? s.secondaryColor ?? "#128C7E");
        setHeartActiveColor(ct.heartActiveColor ?? s.primaryColor ?? "#F05C4F");
        setOfferBadgeColor(ct.offerBadgeColor ?? s.secondaryColor ?? "#128C7E");
        const soc = (s.socialLinks as Record<string, string>) ?? {};
        setFacebook(soc.facebook ?? "");
        setInstagram(soc.instagram ?? "");
        setYoutube(soc.youtube ?? "");

        const ec = (s.emailConfig as Record<string, unknown> | null) ?? null;
        if (ec) {
          if (
            ec.provider === "smtp" ||
            ec.provider === "resend" ||
            ec.provider === "console"
          ) {
            setEmailProvider(ec.provider);
          }
          setSmtpFromName(
            typeof ec.fromName === "string" && ec.fromName
              ? ec.fromName
              : s.storeName ?? "PureCare Mart"
          );
          setSmtpFromEmail(typeof ec.fromEmail === "string" ? ec.fromEmail : "");
          setSmtpHost(typeof ec.smtpHost === "string" ? ec.smtpHost : "");
          setSmtpPort(
            typeof ec.smtpPort === "number" ? String(ec.smtpPort) : "587"
          );
          setSmtpSecure(Boolean(ec.smtpSecure));
          setSmtpUser(typeof ec.smtpUser === "string" ? ec.smtpUser : "");
          setHasSmtpPassword(Boolean(ec.hasSmtpPassword));
          setSmtpPass("");
        } else {
          setSmtpFromName(s.storeName ?? "PureCare Mart");
        }
        setTestEmailTo(s.supportEmail ?? "");
      })
      .finally(() => setLoading(false));
  }, [canRead]);

  if (!canRead) return <AccessDeniedCard permission={PERMISSIONS.SETTINGS_READ} />;

  async function handleTestEmail() {
    if (!testEmailTo.trim()) {
      notify("Enter a recipient email address to test", "error");
      return;
    }
    setTestingEmail(true);
    try {
      const res = await fetch("/api/admin/settings/test-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          toEmail: testEmailTo.trim(),
          emailConfig: {
            provider: emailProvider,
            fromName: smtpFromName,
            fromEmail: smtpFromEmail,
            smtpHost,
            smtpPort: Number(smtpPort) || 587,
            smtpSecure,
            smtpUser,
            ...(smtpPass.trim() ? { smtpPass } : {}),
          },
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        notify(json.error?.message || "SMTP test failed", "error");
        return;
      }
      notify(`Test email sent to ${testEmailTo.trim()} via ${json.data.provider}`);
    } finally {
      setTestingEmail(false);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storeName,
          tagline,
          logoUrl: logoUrl || null,
          faviconUrl: faviconUrl || null,
          supportEmail,
          supportPhone,
          whatsappNumber: whatsappNumber || null,
          address,
          currencyCode,
          currencySymbol,
          primaryColor,
          secondaryColor,
          fontFamily,
          cardTheme: {
            cardBgColor,
            cardBorderColor,
            cardHoverBorderColor,
            cartBtnColor,
            orderBtnColor,
            heartColor,
            heartActiveColor,
            offerBadgeColor,
          },
          announcementText: announcementText || null,
          announcementActive,
          showSearchBar,
          showWishlistButton,
          showCartButton,
          showAccountButton,
          showNewsletter,
          newsletterTitle,
          newsletterSubtitle,
          footerQuickTitle,
          footerUsefulTitle,
          footerCopyright: footerCopyright || null,
          seoTitle: seoTitle || null,
          seoDescription: seoDescription || null,
          socialLinks: {
            ...(facebook ? { facebook } : {}),
            ...(instagram ? { instagram } : {}),
            ...(youtube ? { youtube } : {}),
          },
          emailConfig: {
            provider: emailProvider,
            fromName: smtpFromName,
            fromEmail: smtpFromEmail,
            smtpHost,
            smtpPort: Number(smtpPort) || 587,
            smtpSecure,
            smtpUser,
            ...(smtpPass.trim() ? { smtpPass } : {}),
          },
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        if (smtpPass.trim()) {
          setHasSmtpPassword(true);
          setSmtpPass("");
        }
        notify("Storefront settings saved and cache invalidated");
        router.refresh();
      } else {
        notify(json.error?.message || "Failed to save settings", "error");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {t("admin.nav.settings")}
          </h1>
          <p className="text-xs text-slate-500">
            {locale === "bn"
              ? "ব্র্যান্ডিং, লোগো, হেডার/ফুটার, রঙ, ইমেইল (SMTP) ও এসইও কনফিগারেশন পরিচালনা করুন"
              : "Control branding, uploaded logos/favicons, header visibility, footer builder, typography, colors, and SEO defaults"}
          </p>
        </div>
        <Link
          href="/admin/shipping"
          className="inline-flex items-center gap-2 rounded-xl border border-[#128C7E]/30 bg-[#E6F4F1] px-4 py-2 text-xs font-bold text-[#128C7E] transition-colors hover:bg-[#128C7E] hover:text-white"
        >
          <Scale className="h-4 w-4" />
          <span>{locale === "bn" ? "ওজন-ভিত্তিক ডেলিভারি চার্জ" : "Weight-Based Delivery Charge Config"}</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {loading ? (
        <div className="rounded-xl border bg-white p-8 text-center text-sm text-slate-500">
          Loading settings...
        </div>
      ) : (
        <form
          onSubmit={handleSave}
          className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 text-xs"
        >
          {/* Identity & Media */}
          <div>
            <h2 className="mb-3 text-sm font-bold text-slate-900">
              Brand Identity &amp; Uploads
            </h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="mb-1 block font-semibold">Store Name</label>
                <input
                  required
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  className="h-9 w-full rounded border px-3"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold">Tagline</label>
                <input
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  className="h-9 w-full rounded border px-3"
                />
              </div>
              <AdminImageUpload
                label="Store Logo"
                folder="settings"
                recommendedSize="Recommended: 200 × 56 px (Wide PNG / SVG)"
                hint="Displayed in storefront header & footer • Transparent PNG or SVG recommended • Max 5 MB"
                value={logoUrl}
                onChange={setLogoUrl}
              />
              <AdminImageUpload
                label="Favicon"
                folder="settings"
                recommendedSize="Recommended: 64 × 64 px or 32 × 32 px (1:1 Square)"
                hint="Browser tab icon • PNG, SVG, or ICO • Max 5 MB"
                value={faviconUrl}
                onChange={setFaviconUrl}
              />
            </div>
          </div>

          {/* Theme Colors & Typography */}
          <div className="border-t pt-4">
            <h2 className="mb-3 text-sm font-bold text-slate-900">
              Theme, Typography &amp; Currency
            </h2>
            <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
              <div>
                <label className="mb-1 block font-semibold">Primary Color</label>
                <input
                  type="color"
                  value={primaryColor}
                  onChange={(e) => setPrimaryColor(e.target.value)}
                  className="h-9 w-full rounded border p-1"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold">Secondary Color</label>
                <input
                  type="color"
                  value={secondaryColor}
                  onChange={(e) => setSecondaryColor(e.target.value)}
                  className="h-9 w-full rounded border p-1"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold">Font Family</label>
                <select
                  value={fontFamily}
                  onChange={(e) => setFontFamily(e.target.value)}
                  className="h-9 w-full rounded border px-2"
                >
                  <option value="Plus Jakarta Sans">Plus Jakarta Sans</option>
                  <option value="Inter">Inter</option>
                  <option value="Poppins">Poppins</option>
                  <option value="DM Sans">DM Sans</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold">Currency Code</label>
                <input
                  value={currencyCode}
                  onChange={(e) => setCurrencyCode(e.target.value)}
                  className="h-9 w-full rounded border px-3"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold">Symbol</label>
                <input
                  value={currencySymbol}
                  onChange={(e) => setCurrencySymbol(e.target.value)}
                  className="h-9 w-full rounded border px-3"
                />
              </div>
            </div>
          </div>

          {/* Product Card Theme & Hover Colors */}
          <div className="border-t pt-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Product Card Colors &amp; Hover Border
                </h2>
                <p className="text-[11px] text-slate-500">
                  Customize storefront product card surface, hover border highlight, offer badge, heart icon, Cart &amp; Order Now buttons
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCardBgColor("#FFFFFF");
                  setCardBorderColor("#EBEBEB");
                  setCardHoverBorderColor("#F05C4F");
                  setCartBtnColor("#F05C4F");
                  setOrderBtnColor("#128C7E");
                  setHeartColor("#128C7E");
                  setHeartActiveColor("#F05C4F");
                  setOfferBadgeColor("#128C7E");
                }}
                className="inline-flex items-center gap-1 rounded border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-50"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Reset Defaults</span>
              </button>
            </div>

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_250px]">
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                {[
                  { label: "Card Background", value: cardBgColor, set: setCardBgColor },
                  { label: "Card Border", value: cardBorderColor, set: setCardBorderColor },
                  { label: "Hover Border", value: cardHoverBorderColor, set: setCardHoverBorderColor },
                  { label: "Offer Badge", value: offerBadgeColor, set: setOfferBadgeColor },
                  { label: "Heart Icon", value: heartColor, set: setHeartColor },
                  { label: "Heart (Saved)", value: heartActiveColor, set: setHeartActiveColor },
                  { label: "Cart Button", value: cartBtnColor, set: setCartBtnColor },
                  { label: "Order Button", value: orderBtnColor, set: setOrderBtnColor },
                ].map((item) => (
                  <div key={item.label} className="min-w-0">
                    <label className="mb-1 block truncate font-semibold text-slate-700">
                      {item.label}
                    </label>
                    <div className="flex items-center gap-2 rounded border border-slate-200 bg-slate-50 p-1">
                      <input
                        type="color"
                        value={item.value}
                        onChange={(e) => item.set(e.target.value.toUpperCase())}
                        className="h-7 w-9 shrink-0 cursor-pointer rounded border-0 bg-transparent p-0"
                      />
                      <span className="truncate font-mono text-[11px] font-semibold text-slate-600">
                        {item.value}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Live Card Preview */}
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-3">
                <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Live Card Preview (Hover Me)
                </p>
                <div
                  onMouseEnter={() => setPreviewHovered(true)}
                  onMouseLeave={() => setPreviewHovered(false)}
                  style={{
                    backgroundColor: cardBgColor,
                    borderColor: previewHovered ? cardHoverBorderColor : cardBorderColor,
                    boxShadow: previewHovered
                      ? `0 6px 14px rgba(0,0,0,0.08), 0 0 0 1px ${cardHoverBorderColor}`
                      : undefined,
                  }}
                  className="relative overflow-hidden rounded-[14px] border transition-all duration-200"
                >
                  <span
                    style={{ backgroundColor: offerBadgeColor }}
                    className="absolute left-0 top-0 rounded-br-[16px] rounded-tl-[13px] px-2.5 py-0.5 text-[10px] font-bold text-white"
                  >
                    -20% OFF
                  </span>
                  <span className="absolute right-2.5 top-2">
                    <Heart
                      style={{ color: heartColor }}
                      className="h-4 w-4"
                    />
                  </span>
                  <div className="flex h-24 items-center justify-center px-4 pt-6">
                    <div className="h-14 w-12 rounded-lg bg-slate-100" />
                  </div>
                  <div className="px-3 pb-3 pt-1">
                    <p
                      style={{ color: previewHovered ? cardHoverBorderColor : "#111827" }}
                      className="truncate text-xs font-bold transition-colors"
                    >
                      Ultra Soft Pant Diaper
                    </p>
                    <div className="mt-1 flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star key={n} className="h-2.5 w-2.5 text-amber-400" />
                      ))}
                      <span className="ml-1 text-[10px] text-slate-500">(0)</span>
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-1">
                      <span className="text-sm font-extrabold text-[#F05C4F]">
                        ৳ 1,740
                      </span>
                      <span
                        style={{ backgroundColor: cartBtnColor }}
                        className="inline-flex items-center gap-1 rounded px-2 py-1 text-[10px] font-semibold text-white"
                      >
                        <ShoppingCart className="h-3 w-3" />
                        <span>Cart</span>
                      </span>
                    </div>
                    <div
                      style={{ backgroundColor: orderBtnColor }}
                      className="mt-2 rounded py-1.5 text-center text-[11px] font-bold text-white"
                    >
                      Order Now
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Header Management */}
          <div className="space-y-3 border-t pt-4">
            <h2 className="text-sm font-bold text-slate-900">
              Header &amp; Announcement Bar Controls
            </h2>
            <div className="flex flex-wrap gap-5">
              <label className="flex items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={announcementActive}
                  onChange={(e) => setAnnouncementActive(e.target.checked)}
                />
                <span>Show Announcement Bar</span>
              </label>
              <label className="flex items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={showSearchBar}
                  onChange={(e) => setShowSearchBar(e.target.checked)}
                />
                <span>Show Header Search</span>
              </label>
              <label className="flex items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={showWishlistButton}
                  onChange={(e) => setShowWishlistButton(e.target.checked)}
                />
                <span>Show Wishlist Icon</span>
              </label>
              <label className="flex items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={showCartButton}
                  onChange={(e) => setShowCartButton(e.target.checked)}
                />
                <span>Show Cart Icon</span>
              </label>
              <label className="flex items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={showAccountButton}
                  onChange={(e) => setShowAccountButton(e.target.checked)}
                />
                <span>Show Account / Login</span>
              </label>
            </div>
            <input
              placeholder="Announcement bar text..."
              value={announcementText}
              onChange={(e) => setAnnouncementText(e.target.value)}
              className="h-9 w-full rounded border px-3"
            />
          </div>

          {/* Footer Builder */}
          <div className="space-y-3 border-t pt-4">
            <h2 className="text-sm font-bold text-slate-900">
              Footer &amp; Newsletter Builder
            </h2>
            <label className="flex items-center gap-2 font-semibold">
              <input
                type="checkbox"
                checked={showNewsletter}
                onChange={(e) => setShowNewsletter(e.target.checked)}
              />
              <span>Show Newsletter Section in Footer</span>
            </label>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <input
                placeholder="Newsletter Title"
                value={newsletterTitle}
                onChange={(e) => setNewsletterTitle(e.target.value)}
                className="h-9 rounded border px-3"
              />
              <input
                placeholder="Newsletter Subtitle"
                value={newsletterSubtitle}
                onChange={(e) => setNewsletterSubtitle(e.target.value)}
                className="h-9 rounded border px-3"
              />
              <input
                placeholder="Footer Quick Links Column Title"
                value={footerQuickTitle}
                onChange={(e) => setFooterQuickTitle(e.target.value)}
                className="h-9 rounded border px-3"
              />
              <input
                placeholder="Footer Useful Links Column Title"
                value={footerUsefulTitle}
                onChange={(e) => setFooterUsefulTitle(e.target.value)}
                className="h-9 rounded border px-3"
              />
              <input
                placeholder="Custom Copyright Text (optional)"
                value={footerCopyright}
                onChange={(e) => setFooterCopyright(e.target.value)}
                className="h-9 rounded border px-3 md:col-span-2"
              />
            </div>
          </div>

          {/* Contact & Social */}
          <div className="space-y-3 border-t pt-4">
            <h2 className="text-sm font-bold text-slate-900">
              Contact Information &amp; Social Media
            </h2>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <input
                type="email"
                required
                placeholder="Support Email"
                value={supportEmail}
                onChange={(e) => setSupportEmail(e.target.value)}
                className="h-9 rounded border px-3"
              />
              <input
                required
                placeholder="Support Phone"
                value={supportPhone}
                onChange={(e) => setSupportPhone(e.target.value)}
                className="h-9 rounded border px-3"
              />
              <input
                placeholder="WhatsApp Number"
                value={whatsappNumber}
                onChange={(e) => setWhatsappNumber(e.target.value)}
                className="h-9 rounded border px-3"
              />
              <input
                placeholder="Store Address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="h-9 rounded border px-3"
              />
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <input
                placeholder="Facebook URL"
                value={facebook}
                onChange={(e) => setFacebook(e.target.value)}
                className="h-9 rounded border px-3"
              />
              <input
                placeholder="Instagram URL"
                value={instagram}
                onChange={(e) => setInstagram(e.target.value)}
                className="h-9 rounded border px-3"
              />
              <input
                placeholder="YouTube URL"
                value={youtube}
                onChange={(e) => setYoutube(e.target.value)}
                className="h-9 rounded border px-3"
              />
            </div>
          </div>

          {/* Email & SMTP Configuration */}
          <div className="space-y-4 border-t pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-[#128C7E]" />
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Email &amp; SMTP Configuration (Password Reset OTP &amp; Order Alerts)
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Configure SMTP credentials so customers receive 6-digit password reset OTPs and order emails
                  </p>
                </div>
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                  emailProvider === "smtp"
                    ? "bg-emerald-100 text-[#128C7E]"
                    : emailProvider === "resend"
                      ? "bg-blue-100 text-blue-700"
                      : "bg-amber-100 text-amber-800"
                }`}
              >
                {emailProvider === "smtp"
                  ? "SMTP Active"
                  : emailProvider === "resend"
                    ? "Resend API"
                    : "Console Mode (No real mail)"}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <div>
                <label className="mb-1 block font-semibold">Email Provider</label>
                <select
                  value={emailProvider}
                  onChange={(e) =>
                    setEmailProvider(
                      e.target.value as "smtp" | "resend" | "console"
                    )
                  }
                  className="h-9 w-full rounded border px-2 font-semibold"
                >
                  <option value="smtp">SMTP (Gmail / Hostinger / Brevo / Custom)</option>
                  <option value="resend">Resend API (RESEND_API_KEY env)</option>
                  <option value="console">Console Log (Local Dev Only)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold">Sender Name</label>
                <input
                  placeholder="PureCare Mart"
                  value={smtpFromName}
                  onChange={(e) => setSmtpFromName(e.target.value)}
                  className="h-9 w-full rounded border px-3"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold">Sender From Email</label>
                <input
                  type="email"
                  placeholder="no-reply@yourdomain.com"
                  value={smtpFromEmail}
                  onChange={(e) => setSmtpFromEmail(e.target.value)}
                  className="h-9 w-full rounded border px-3"
                />
              </div>
            </div>

            {emailProvider === "smtp" && (
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-4">
                  <div className="md:col-span-2">
                    <label className="mb-1 block font-semibold">SMTP Host *</label>
                    <input
                      placeholder="e.g. smtp.gmail.com"
                      value={smtpHost}
                      onChange={(e) => setSmtpHost(e.target.value)}
                      className="h-9 w-full rounded border bg-white px-3"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold">SMTP Port *</label>
                    <input
                      type="number"
                      min="1"
                      max="65535"
                      placeholder="587"
                      value={smtpPort}
                      onChange={(e) => {
                        const val = e.target.value;
                        setSmtpPort(val);
                        if (val === "465") setSmtpSecure(true);
                        else if (val === "587") setSmtpSecure(false);
                      }}
                      className="h-9 w-full rounded border bg-white px-3"
                    />
                  </div>
                  <div className="flex items-end pb-1.5">
                    <label className="flex cursor-pointer items-center gap-2 font-semibold text-slate-700">
                      <input
                        type="checkbox"
                        checked={smtpSecure}
                        onChange={(e) => setSmtpSecure(e.target.checked)}
                        className="accent-[#128C7E]"
                      />
                      <span>Use SSL/TLS (465)</span>
                    </label>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-semibold">
                      SMTP Username / Email
                    </label>
                    <input
                      placeholder="your-email@gmail.com"
                      value={smtpUser}
                      onChange={(e) => setSmtpUser(e.target.value)}
                      className="h-9 w-full rounded border bg-white px-3"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold">
                      SMTP Password / App Password{" "}
                      {hasSmtpPassword && (
                        <span className="font-normal text-[#128C7E]">
                          (Saved — leave blank to keep existing)
                        </span>
                      )}
                    </label>
                    <PasswordInput
                      autoComplete="new-password"
                      placeholder={
                        hasSmtpPassword
                          ? "•••••••••••• (saved)"
                          : "Enter SMTP password or Gmail App Password"
                      }
                      value={smtpPass}
                      onChange={(e) => setSmtpPass(e.target.value)}
                    />
                  </div>
                </div>

                <p className="text-[11px] text-slate-500">
                  <b>Tip for Gmail:</b> Enable 2-Step Verification and generate a 16-character{" "}
                  <b>App Password</b>, then use Host <code>smtp.gmail.com</code>, Port{" "}
                  <code>587</code> (STARTTLS) or <code>465</code> (SSL/TLS).
                </p>

                {canWrite && (
                  <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 pt-3">
                    <input
                      type="email"
                      placeholder="Test recipient email..."
                      value={testEmailTo}
                      onChange={(e) => setTestEmailTo(e.target.value)}
                      className="h-9 w-64 rounded border bg-white px-3"
                    />
                    <button
                      type="button"
                      disabled={testingEmail}
                      onClick={() => void handleTestEmail()}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#128C7E] px-4 font-bold text-white hover:bg-[#0e7367] disabled:opacity-60"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>
                        {testingEmail ? "Sending Test..." : "Test SMTP & Send Email"}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* SEO */}
          <div className="grid grid-cols-1 gap-4 border-t pt-4 md:grid-cols-2">
            <input
              placeholder="Default SEO Title"
              value={seoTitle}
              onChange={(e) => setSeoTitle(e.target.value)}
              className="h-9 rounded border px-3"
            />
            <input
              placeholder="Default SEO Description"
              value={seoDescription}
              onChange={(e) => setSeoDescription(e.target.value)}
              className="h-9 rounded border px-3"
            />
          </div>

          {canWrite && (
            <button
              type="submit"
              disabled={saving}
              className="flex items-center gap-1.5 rounded-lg bg-[#F05C4F] px-6 py-2.5 text-sm font-bold text-white hover:bg-[#df4d40] disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              <span>{saving ? "Saving..." : "Save All Settings"}</span>
            </button>
          )}
        </form>
      )}
    </div>
  );
}
