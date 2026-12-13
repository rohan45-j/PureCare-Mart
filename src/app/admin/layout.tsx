import React from "react";
import type { Metadata } from "next";
import { getPublicStoreBootstrap } from "@/services/cms.service";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  try {
    const bootstrap = await getPublicStoreBootstrap();
    const s = bootstrap.settings;
    const storeName = s?.storeName || "PureCare Mart";
    const iconUrl = s?.faviconUrl || "/images/default-favicon.svg";
    return {
      title: `${storeName} — Admin Portal`,
      description: `Store administration and management dashboard for ${storeName}.`,
      icons: {
        icon: iconUrl,
        shortcut: iconUrl,
        apple: iconUrl,
      },
    };
  } catch {
    return {
      title: "PureCare Mart — Admin Portal",
      icons: {
        icon: "/images/default-favicon.svg",
      },
    };
  }
}

export default function AdminRootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
