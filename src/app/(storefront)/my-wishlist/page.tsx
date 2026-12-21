"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Heart } from "lucide-react";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { ProductCard } from "@/components/storefront/ProductCard";
import type { ProductCardData } from "@/components/storefront/QuickViewModal";
import { useStorefront } from "@/components/storefront/StorefrontProviders";

export default function WishlistPage() {
  const { locale, t } = useLocale();
  const { customer, wishlistIds } = useStorefront();
  const [products, setProducts] = useState<ProductCardData[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        if (customer) {
          const res = await fetch("/api/account/wishlist", { cache: "no-store" });
          const json = await res.json();
          if (res.ok && json.success) {
            setProducts(
              (json.data ?? []).map((w: { product: ProductCardData }) => w.product)
            );
            return;
          }
        }
        // Guest wishlist fallback: fetch catalog items matching local wishlistIds
        if (wishlistIds.size > 0) {
          const res = await fetch("/api/storefront/products?limit=60");
          const json = await res.json();
          if (res.ok && json.success) {
            setProducts(
              (json.data ?? []).filter((p: ProductCardData) =>
                wishlistIds.has(p.id)
              )
            );
          }
        } else {
          setProducts([]);
        }
      } finally {
        setLoading(false);
      }
    }
    void load();
  }, [customer, wishlistIds]);

  return (
    <div className="mx-auto max-w-[1340px] px-3 py-6 md:px-4 md:py-8">
      <h1 className="mb-6 text-2xl font-bold text-[#222222]">{t("account.wishlist")}</h1>

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          {t("common.loading")}
        </div>
      ) : products.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
          <Heart className="mx-auto h-12 w-12 text-slate-300" />
          <p className="mt-3 text-base font-bold text-[#222222]">
            {locale === "bn" ? "আপনার উইশলিস্ট খালি" : "Your wishlist is empty"}
          </p>
          <Link
            href="/products"
            className="mt-4 inline-block rounded bg-[#F05C4F] px-6 py-2.5 text-sm font-bold text-white"
          >
            {t("cart.browseProducts")}
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {products.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </div>
  );
}
