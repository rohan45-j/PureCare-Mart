import React from "react";
import Link from "next/link";
import { ChevronRight, ShieldCheck, Tag } from "lucide-react";
import { getPublicHomepageData } from "@/services/cms.service";
import { queryPublicProducts } from "@/services/catalog.service";
import { BrandCarousel } from "@/components/storefront/BrandCarousel";
import { CategoryCarousel } from "@/components/storefront/CategoryCarousel";
import { CountdownTimer } from "@/components/storefront/CountdownTimer";
import { HeroCarousel } from "@/components/storefront/HeroCarousel";
import { ProductCard, type ProductCardData } from "@/components/storefront/ProductCard";
import { getServerI18n } from "@/lib/i18n/server";
import { formatBdt } from "@/lib/utils/format";

export const dynamic = "force-dynamic";

interface HomepageConfig {
  showHero?: boolean;
  showCategories?: boolean;
  categoriesTitle?: string;
  showPromoBanners?: boolean;
  showCouponStrip?: boolean;
  showFeaturedProducts?: boolean;
  featuredProductsTitle?: string;
  showBrands?: boolean;
  brandsTitle?: string;
  showPromoContent?: boolean;
  promoHighlights?: Array<{ title: string; subtitle: string }>;
  blockOrder?: string[];
}

function serializeProducts(list: Array<Record<string, unknown>>): ProductCardData[] {
  return list.map((p) => ({
    id: String(p.id),
    title: String(p.title),
    slug: String(p.slug),
    shortDescription: (p.shortDescription as string | null) ?? null,
    baseRegularPrice: Number(p.baseRegularPrice),
    baseSalePrice: Number(p.baseSalePrice),
    weightGrams: Number(p.weightGrams ?? 0),
    ratingAvg: Number(p.ratingAvg ?? 0),
    reviewCount: Number(p.reviewCount ?? 0),
    category: (p.category as { name: string; slug: string } | null) ?? null,
    images: (p.images as Array<{ url: string; altText?: string | null }>) ?? [],
    variants: ((p.variants as Array<Record<string, unknown>>) ?? []).map((v) => ({
      id: String(v.id),
      sku: String(v.sku),
      title: String(v.title),
      size: (v.size as string | null) ?? null,
      colorName: (v.colorName as string | null) ?? null,
      colorHex: (v.colorHex as string | null) ?? null,
      regularPrice: Number(v.regularPrice),
      salePrice: Number(v.salePrice),
      weightGrams: v.weightGrams != null ? Number(v.weightGrams) : null,
      isDefault: Boolean(v.isDefault),
      inventory: v.inventory
        ? {
            quantityOnHand: Number(
              (v.inventory as { quantityOnHand: number }).quantityOnHand
            ),
          }
        : null,
    })),
  }));
}

export default async function StorefrontHomePage() {
  const { locale, t, tLabel } = await getServerI18n();
  let homeData: Awaited<ReturnType<typeof getPublicHomepageData>> | null = null;
  let fallbackCatalog: ProductCardData[] = [];
  let dbUnavailable = false;

  try {
    homeData = await getPublicHomepageData();
    const { items } = await queryPublicProducts({ skip: 0, limit: 10 });
    fallbackCatalog = serializeProducts(items as unknown as Array<Record<string, unknown>>);
  } catch (err) {
    console.error("[HOMEPAGE_DB_ERROR]", err);
    dbUnavailable = true;
  }

  const cfg: HomepageConfig = (homeData?.homepageConfig as HomepageConfig) ?? {};
  const banners = homeData?.banners ?? [];
  const promoBanners = homeData?.promoBanners ?? [];
  const categories = homeData?.categories ?? [];
  const brands = homeData?.brands ?? [];
  const sections = homeData?.sections ?? [];
  const activeCoupons = homeData?.activeCoupons ?? [];
  const featuredProducts = serializeProducts(
    (homeData?.featuredProducts ?? []) as unknown as Array<Record<string, unknown>>
  );
  const promoHighlights = Array.isArray(cfg.promoHighlights)
    ? cfg.promoHighlights
    : [];

  const blocks: Record<string, React.ReactNode> = {
    hero:
      cfg.showHero !== false && banners.length > 0 ? (
        <HeroCarousel key="hero" banners={banners} />
      ) : null,

    categories:
      cfg.showCategories !== false && categories.length > 0 ? (
        <section
          key="categories"
          className="mx-auto mt-6 max-w-[1440px] px-3 sm:px-6 md:mt-9 lg:px-8"
        >
          <div className="rounded-2xl bg-slate-50/70 p-4 ring-1 ring-slate-200/70 sm:p-5 md:bg-transparent md:p-0 md:ring-0">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="h-6 w-1 rounded-full bg-[var(--shop-primary,#F05C4F)]" />
                <h2 className="text-[20px] font-extrabold tracking-tight text-slate-900 md:text-[24px]">
                  {tLabel(cfg.categoriesTitle || "Shop by Categories")}
                </h2>
              </div>
              <Link
                href="/categories"
                className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-700 transition-colors hover:border-[#F05C4F] hover:text-[#F05C4F]"
              >
                <span>{t("common.viewAll")}</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <CategoryCarousel
              categories={categories.map((cat) => ({
                id: cat.id,
                name: cat.name,
                slug: cat.slug,
                iconUrl: cat.iconUrl,
              }))}
            />
          </div>
        </section>
      ) : null,

    sections:
      sections.length > 0 ? (
        <React.Fragment key="sections">
          {sections.map((section) => {
            const products = serializeProducts(
              section.products as unknown as Array<Record<string, unknown>>
            );
            if (products.length === 0) return null;

            return (
              <section
                key={section.id}
                className="mx-auto mt-8 max-w-[1440px] px-3 sm:px-6 md:mt-11 lg:px-8"
              >
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="h-6 w-1 rounded-full bg-[var(--shop-secondary,#128C7E)]" />
                    <h2 className="text-[20px] font-extrabold tracking-tight text-slate-900 md:text-[24px]">
                      {tLabel(section.title)}
                    </h2>
                    {section.hasCountdown && section.countdownEndsAt && (
                      <CountdownTimer
                        endsAt={new Date(section.countdownEndsAt).toISOString()}
                      />
                    )}
                  </div>

                  <Link
                    href={`/products?section=${encodeURIComponent(section.slug)}`}
                    className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-700 transition-colors hover:border-[#F05C4F] hover:text-[#F05C4F]"
                  >
                    <span>{t("common.viewAll")}</span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                  {products.map((product) => (
                    <ProductCard key={product.id} product={product} />
                  ))}
                </div>
              </section>
            );
          })}
        </React.Fragment>
      ) : null,

    coupons:
      cfg.showCouponStrip !== false && activeCoupons.length > 0 ? (
        <section
          key="coupons"
          className="mx-auto mt-8 max-w-[1440px] px-3 sm:px-6 lg:px-8"
        >
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
            {activeCoupons.map((c) => (
              <div
                key={c.id}
                className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-2xl border border-dashed border-[#F05C4F]/80 bg-[#FEF2F2]/70 px-4 py-3.5 shadow-xs"
              >
                <div className="flex items-center gap-2.5">
                  <Tag className="h-5 w-5 shrink-0 text-[#F05C4F]" />
                  <div>
                    <p className="text-xs font-extrabold text-[#F05C4F]">
                      {locale === "bn" ? "কুপন কোড:" : "USE CODE:"} {c.code}
                    </p>
                    <p className="text-[11px] text-slate-600">
                      {c.description ||
                        (c.discountType === "PERCENTAGE"
                          ? `${Number(c.discountValue)}% ${locale === "bn" ? "ছাড়" : "OFF"}`
                          : `${formatBdt(Number(c.discountValue))} ${locale === "bn" ? "ছাড়" : "OFF"}`)}
                    </p>
                  </div>
                </div>
                <Link
                  href="/products"
                  className="shrink-0 rounded bg-[#F05C4F] px-3 py-1.5 text-[11px] font-bold text-white"
                >
                  {locale === "bn" ? "কিনুন" : "Shop"}
                </Link>
              </div>
            ))}
          </div>
        </section>
      ) : null,

    promoBanners:
      cfg.showPromoBanners !== false && promoBanners.length > 0 ? (
        <section
          key="promoBanners"
          className="mx-auto mt-8 max-w-[1440px] px-3 sm:px-6 lg:px-8"
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {promoBanners.map((promo) => (
              <Link
                key={promo.id}
                href={promo.targetUrl || "/products"}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition-all hover:-translate-y-0.5 hover:shadow-md"
              >
                <img
                  src={promo.desktopImageUrl}
                  alt={promo.title}
                  className="block h-auto w-full object-contain"
                />
              </Link>
            ))}
          </div>
        </section>
      ) : null,

    featuredProducts:
      cfg.showFeaturedProducts !== false &&
      (featuredProducts.length > 0 || fallbackCatalog.length > 0) ? (
        <section
          key="featuredProducts"
          className="mx-auto mt-9 max-w-[1440px] px-3 sm:px-6 lg:px-8"
        >
          <div className="mb-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="h-6 w-1 rounded-full bg-[var(--shop-primary,#F05C4F)]" />
              <h2 className="text-[20px] font-extrabold tracking-tight text-slate-900 md:text-[24px]">
                {tLabel(cfg.featuredProductsTitle || "Featured Products")}
              </h2>
            </div>
            <Link
              href="/products"
              className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-700 transition-colors hover:border-[#F05C4F] hover:text-[#F05C4F]"
            >
              <span>{t("common.viewAll")}</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {(featuredProducts.length > 0 ? featuredProducts : fallbackCatalog).map(
              (product) => (
                <ProductCard key={product.id} product={product} />
              )
            )}
          </div>
        </section>
      ) : null,

    brands:
      cfg.showBrands !== false && brands.length > 0 ? (
        <section
          key="brands"
          className="mx-auto mt-9 max-w-[1440px] px-3 sm:px-6 lg:px-8"
        >
          <div className="mb-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="h-6 w-1 rounded-full bg-[var(--shop-secondary,#128C7E)]" />
              <h2 className="text-[20px] font-extrabold tracking-tight text-slate-900 md:text-[24px]">
                {tLabel(cfg.brandsTitle || "Popular Brands")}
              </h2>
            </div>
            <Link
              href="/brands"
              className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-700 transition-colors hover:border-[#F05C4F] hover:text-[#F05C4F]"
            >
              <span>{t("common.viewAll")}</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <BrandCarousel
            brands={brands.map((brand) => ({
              id: brand.id,
              name: brand.name,
              slug: brand.slug,
              logoUrl: brand.logoUrl,
            }))}
          />
        </section>
      ) : null,

    promoContent:
      cfg.showPromoContent !== false && promoHighlights.length > 0 ? (
        <section
          key="promoContent"
          className="mx-auto mt-10 max-w-[1440px] px-3 sm:px-6 lg:px-8"
        >
          <div className="grid grid-cols-1 gap-3.5 rounded-2xl border border-slate-200/80 bg-gradient-to-br from-slate-50/90 via-white to-[#E6F4F1]/30 p-4 shadow-xs sm:grid-cols-2 sm:gap-4 sm:p-5 lg:grid-cols-4">
            {promoHighlights.map((item, idx) => (
              <div
                key={idx}
                className="group flex items-center gap-3.5 rounded-xl border border-transparent bg-white/80 p-3 transition-all duration-300 ease-out hover:-translate-y-0.5 hover:border-[#128C7E]/25 hover:bg-white hover:shadow-sm"
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#E6F4F1] text-[#128C7E] transition-all duration-300 group-hover:scale-110 group-hover:bg-[#128C7E] group-hover:text-white">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#222222] transition-colors group-hover:text-[#128C7E]">
                    {item.title}
                  </h3>
                  <p className="text-xs text-slate-500">{item.subtitle}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null,
  };

  const defaultOrder = [
    "hero",
    "categories",
    "sections",
    "coupons",
    "promoBanners",
    "featuredProducts",
    "brands",
    "promoContent",
  ];
  const order = Array.isArray(cfg.blockOrder) && cfg.blockOrder.length > 0
    ? cfg.blockOrder
    : defaultOrder;

  return (
    <div className="bg-[#F4F5F7] pb-8 md:bg-white">
      {dbUnavailable && (
        <div className="mx-auto mt-6 max-w-[1340px] px-4">
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
            Database connection is not configured yet. Configure <code>.env</code> with your PostgreSQL <code>DATABASE_URL</code> and run migrations &amp; seed to display live catalog items.
          </div>
        </div>
      )}

      {order.map((key) => blocks[key] ?? null)}
    </div>
  );
}
