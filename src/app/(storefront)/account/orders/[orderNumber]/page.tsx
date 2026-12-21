"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { useLocale } from "@/components/i18n/LocaleProvider";
import {
  OrderTrackingCard,
  type TrackedOrderDto,
} from "@/components/storefront/OrderTrackingCard";

export default function CustomerOrderDetailPage() {
  const params = useParams<{ orderNumber: string }>();
  const router = useRouter();
  const { locale, t } = useLocale();
  const [order, setOrder] = useState<TrackedOrderDto | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/account/orders/${params.orderNumber}`, { cache: "no-store" })
      .then(async (res) => {
        if (res.status === 401) {
          router.push(`/login?navigateFrom=/account/orders/${params.orderNumber}`);
          return null;
        }
        return res.json();
      })
      .then((json) => {
        if (json?.success) setOrder(json.data);
      })
      .finally(() => setLoading(false));
  }, [params.orderNumber, router]);

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-center text-sm text-slate-500">
        {t("common.loading")}
      </div>
    );
  }

  if (!order) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-center">
        <p className="text-base font-bold">
          {locale === "bn" ? "অর্ডার পাওয়া যায়নি" : "Order not found"}
        </p>
        <Link
          href="/account/orders"
          className="mt-4 inline-block text-sm font-semibold text-[#F05C4F] hover:underline"
        >
          {t("account.orderHistory")}
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/account/orders"
          className="inline-flex items-center gap-2 text-sm font-bold text-slate-700 hover:text-[#F05C4F]"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white">
            <ArrowLeft className="h-4 w-4" />
          </span>
          <span>{t("account.orderHistory")}</span>
        </Link>
      </div>

      <OrderTrackingCard order={order} />
    </div>
  );
}
