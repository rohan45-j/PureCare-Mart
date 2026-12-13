import React from "react";
import { redirect } from "next/navigation";
import { getAdminAuthContext } from "@/lib/auth/session";
import { getPublicStoreBootstrap } from "@/services/cms.service";
import { AdminProviders } from "@/components/admin/AdminProviders";
import { AdminShell } from "@/components/admin/AdminShell";

export const dynamic = "force-dynamic";

export default async function AdminDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const admin = await getAdminAuthContext();
  if (!admin) {
    redirect("/admin/login");
  }

  let brand = {
    storeName: "PureCare Mart",
    logoUrl: "/images/brand-logo.svg" as string | null,
    faviconUrl: null as string | null,
  };

  try {
    const bootstrap = await getPublicStoreBootstrap();
    if (bootstrap.settings) {
      brand = {
        storeName: bootstrap.settings.storeName || brand.storeName,
        logoUrl: bootstrap.settings.logoUrl || brand.logoUrl,
        faviconUrl: bootstrap.settings.faviconUrl || null,
      };
    }
  } catch {
    // fallback brand
  }

  return (
    <AdminProviders
      admin={{
        adminId: admin.adminId,
        userId: admin.userId,
        name: admin.name,
        email: admin.email,
        roleId: admin.roleId,
        roleSlug: admin.roleSlug,
        roleName: admin.roleName,
        permissions: Array.from(admin.permissions),
      }}
    >
      <AdminShell brand={brand}>{children}</AdminShell>
    </AdminProviders>
  );
}
