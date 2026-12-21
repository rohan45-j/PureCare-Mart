import React, { Suspense } from "react";
import { ShieldCheck } from "lucide-react";
import { getPublicStoreBootstrap } from "@/services/cms.service";
import { AdminLoginForm } from "@/components/admin/AdminLoginForm";
import { getServerI18n } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

export default async function AdminLoginPage() {
  const { locale, t } = await getServerI18n();
  let storeName = "PureCare Mart";
  let logoUrl: string | null = "/images/brand-logo.svg";

  try {
    const bootstrap = await getPublicStoreBootstrap();
    if (bootstrap.settings) {
      storeName = bootstrap.settings.storeName || storeName;
      logoUrl = bootstrap.settings.logoUrl || logoUrl;
    }
  } catch {
    // fallback defaults
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950 px-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-7 shadow-2xl">
        <div className="flex flex-col items-center text-center">
          {logoUrl ? (
            <div className="flex items-center justify-center rounded-xl bg-white px-4 py-2 shadow-sm">
              <img
                src={logoUrl}
                alt={storeName}
                className="h-9 w-auto max-w-[180px] object-contain"
              />
            </div>
          ) : (
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#F05C4F]/20 text-[#F05C4F]">
              <ShieldCheck className="h-7 w-7" />
            </div>
          )}
          <h1 className="mt-3 text-xl font-extrabold text-white">
            {storeName} {t("admin.staffLoginTitle")}
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            {locale === "bn"
              ? "অনুমোদিত স্টাফ সাইন-ইন ও রোল-ভিত্তিক অ্যাক্সেস"
              : "Authorized staff sign-in with role-based access control"}
          </p>
        </div>

        <Suspense
          fallback={
            <div className="mt-6 text-center text-xs text-slate-400">
              {t("common.loading")}
            </div>
          }
        >
          <AdminLoginForm />
        </Suspense>
      </div>
    </div>
  );
}
