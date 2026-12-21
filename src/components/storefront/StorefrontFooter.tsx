"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Mail, MapPin, Phone, Send } from "lucide-react";
import { useLocale } from "@/components/i18n/LocaleProvider";
import type { NavMenuNode, PublicSettingsDto } from "./StorefrontHeader";
import { useStorefront } from "./StorefrontProviders";

export function StorefrontFooter({
  settings,
  quickLinks,
  usefulLinks,
}: {
  settings: PublicSettingsDto;
  quickLinks: NavMenuNode[];
  usefulLinks: NavMenuNode[];
}) {
  const { notify } = useStorefront();
  const { t, tLabel } = useLocale();
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubscribe(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/storefront/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        notify(json.error?.message || "Subscription failed", "error");
        return;
      }
      setEmail("");
      notify("Subscribed to newsletter offers!");
    } catch {
      notify("Unable to subscribe right now", "error");
    } finally {
      setSubmitting(false);
    }
  }

  const social = settings.socialLinks ?? {};

  return (
    <footer className="mt-10 border-t border-slate-200 bg-[#F3F3F3] pb-20 text-[#333333] md:pb-6">
      {/* Newsletter Strip */}
      {settings.showNewsletter && (
        <div className="border-b border-slate-200 bg-gradient-to-r from-[#E6F4F1]/45 via-white to-[#FEF2F2]/45">
          <div className="mx-auto flex max-w-[1440px] flex-col items-start justify-between gap-4 px-4 py-7 sm:px-6 md:flex-row md:items-center lg:px-8">
            <div>
              <h3 className="text-lg font-extrabold tracking-tight text-[#222222]">
                {settings.newsletterTitle}
              </h3>
              <p className="text-sm text-slate-600">
                {settings.newsletterSubtitle}
              </p>
            </div>
            <form
              onSubmit={handleSubscribe}
              className="flex w-full max-w-md items-center gap-2"
            >
              <input
                id="footer-newsletter-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t("footer.emailPlaceholder")}
                aria-label="Newsletter email"
                className="h-11 flex-1 rounded-lg border border-slate-300 bg-white px-3.5 text-sm shadow-2xs transition-all focus:border-[#F05C4F] focus:ring-4 focus:ring-[#F05C4F]/10 focus:outline-none"
              />
              <button
                type="submit"
                disabled={submitting}
                className="flex h-11 shrink-0 items-center gap-1.5 rounded-lg bg-[#F05C4F] px-5 text-sm font-bold text-white shadow-xs transition-all duration-200 hover:bg-[#df4d40] hover:shadow-sm active:scale-95 disabled:opacity-60"
              >
                <Send className="h-3.5 w-3.5" />
                <span>{submitting ? t("common.saving") : t("footer.subscribeBtn")}</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 4-Column Footer Body */}
      <div className="mx-auto grid max-w-[1440px] grid-cols-1 gap-8 px-4 py-10 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
        {/* Column 1: Brand + Social (centered on mobile, standard left-aligned on desktop columns) */}
        <div className="flex flex-col items-center text-center sm:items-start sm:text-left">
          <Link href="/" className="inline-block">
            <img
              src={settings.logoUrl || "/images/brand-logo.svg"}
              alt={settings.storeName}
              className="h-14 w-auto max-w-[240px] object-contain sm:h-16 sm:max-w-[260px]"
            />
          </Link>
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-slate-600">
            {settings.tagline}
          </p>
          <div className="mt-4 flex items-center justify-center gap-2.5 sm:justify-start">
            {social.facebook && (
              <a
                href={social.facebook}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Facebook"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-300 bg-white text-[#1877F2] transition-all hover:-translate-y-0.5 hover:border-[#1877F2] hover:bg-[#1877F2] hover:text-white"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
                  <path d="M13.5 22v-8h2.7l.4-3h-3.1V9.1c0-.87.24-1.46 1.5-1.46h1.6V4.96c-.28-.04-1.23-.12-2.34-.12-2.32 0-3.9 1.41-3.9 4v2.16H7.7v3h2.66v8h3.14Z" />
                </svg>
              </a>
            )}
            {social.instagram && (
              <a
                href={social.instagram}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Instagram"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-300 bg-white text-[#E4405F] transition-all hover:-translate-y-0.5 hover:border-[#E4405F] hover:bg-[#E4405F] hover:text-white"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                  <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                  <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
                </svg>
              </a>
            )}
            {social.youtube && (
              <a
                href={social.youtube}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="YouTube"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-300 bg-white text-[#FF0000] transition-all hover:-translate-y-0.5 hover:border-[#FF0000] hover:bg-[#FF0000] hover:text-white"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
                  <path d="M21.58 7.19a2.75 2.75 0 0 0-1.94-1.95C17.93 4.75 12 4.75 12 4.75s-5.93 0-7.64.49A2.75 2.75 0 0 0 2.42 7.2 28.6 28.6 0 0 0 2 12c0 1.65.14 3.29.42 4.81a2.75 2.75 0 0 0 1.94 1.95c1.71.49 7.64.49 7.64.49s5.93 0 7.64-.49a2.75 2.75 0 0 0 1.94-1.95c.28-1.52.42-3.16.42-4.81s-.14-3.29-.42-4.81ZM10 15V9l5.2 3L10 15Z" />
                </svg>
              </a>
            )}
            {settings.whatsappNumber && (
              <a
                href={`https://wa.me/${settings.whatsappNumber.replace(/[^0-9+]/g, "")}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="WhatsApp"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-300 bg-white text-[#25D366] transition-all hover:-translate-y-0.5 hover:border-[#25D366] hover:bg-[#25D366] hover:text-white"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
                  <path d="M12.04 2a9.9 9.9 0 0 0-8.57 14.84L2 22l5.31-1.39A9.92 9.92 0 1 0 12.04 2Zm5.8 14.08c-.24.68-1.42 1.3-1.97 1.38-.5.07-1.14.1-1.84-.12-.43-.14-.98-.32-1.69-.63-2.97-1.28-4.91-4.27-5.06-4.47-.15-.2-1.21-1.61-1.21-3.08 0-1.47.77-2.19 1.04-2.49.27-.3.59-.38.79-.38.2 0 .39 0 .56.01.18.01.42-.07.66.5.24.59.83 2.02.9 2.17.07.15.12.32.02.52-.1.2-.15.32-.3.5-.15.17-.31.39-.45.52-.15.15-.3.31-.13.6.17.3.76 1.26 1.64 2.04 1.13 1.01 2.08 1.32 2.38 1.47.3.15.47.13.65-.07.17-.2.74-.86.94-1.15.2-.3.4-.25.67-.15.27.1 1.73.82 2.03.97.3.15.5.22.57.34.07.12.07.7-.17 1.38Z" />
                </svg>
              </a>
            )}
          </div>
        </div>

        {/* Column 2: Contact Us */}
        <div>
          <h4 className="mb-3.5 text-lg font-semibold tracking-tight text-[#333333]">
            {t("footer.contactUs")}
          </h4>
          <ul className="space-y-2.5 text-sm text-slate-600">
            <li className="flex items-start gap-2.5">
              <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#F05C4F]" />
              <a
                href={`mailto:${settings.supportEmail}`}
                className="hover:text-[#128C7E]"
              >
                {settings.supportEmail}
              </a>
            </li>
            <li className="flex items-start gap-2.5">
              <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[#F05C4F]" />
              <a
                href={`tel:${settings.supportPhone}`}
                className="hover:text-[#128C7E]"
              >
                {settings.supportPhone}
              </a>
            </li>
            <li className="flex items-start gap-2.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#F05C4F]" />
              <span>{settings.address}</span>
            </li>
          </ul>
        </div>

        {/* Column 3: Quick Links */}
        <div>
          <h4 className="mb-3.5 text-lg font-semibold tracking-tight text-[#333333]">
            {tLabel(settings.footerQuickTitle)}
          </h4>
          <ul className="space-y-2 text-sm text-slate-600">
            {quickLinks.map((link) => (
              <li key={link.id}>
                <Link
                  href={link.href}
                  className="transition-colors hover:text-[#128C7E]"
                >
                  {tLabel(link.label)}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {/* Column 4: Useful Links */}
        <div>
          <h4 className="mb-3.5 text-lg font-semibold tracking-tight text-[#333333]">
            {tLabel(settings.footerUsefulTitle)}
          </h4>
          <ul className="space-y-2 text-sm text-slate-600">
            {usefulLinks.map((link) => (
              <li key={link.id}>
                <Link
                  href={link.href}
                  className="transition-colors hover:text-[#128C7E]"
                >
                  {tLabel(link.label)}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Bottom Copyright + Payment Gateway Strip */}
      <div className="border-t border-slate-200 bg-slate-200/40 px-4 py-4 text-xs text-slate-600 sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-[1440px] flex-col items-center justify-between gap-3 text-center lg:flex-row lg:gap-6 lg:text-left">
          <p className="shrink-0">
            {settings.footerCopyright ||
              `Copyright © ${new Date().getFullYear()} ${settings.storeName}. All rights reserved.`}
          </p>

          <div className="order-first w-full max-w-[820px] min-w-0 lg:order-none lg:flex-1">
            <img
              src="/images/payment-methods-banner.png"
              alt="Pay With VISA, Mastercard, Amex, bKash, Rocket, Upay, Nagad and Verified by SSLCommerz"
              loading="lazy"
              className="mx-auto h-auto w-full max-w-full rounded-md object-contain"
            />
          </div>

          <p className="shrink-0 font-medium text-slate-600">
            {t("footer.developedBy")}{" "}
            <a
              href="https://arntech.netlify.app/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-[#128C7E] transition-colors hover:text-[#F05C4F] hover:underline"
            >
              ARN Tech
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
