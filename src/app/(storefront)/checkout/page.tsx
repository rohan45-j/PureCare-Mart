"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Banknote,
  CheckCircle2,
  FlaskConical,
  Mail,
  MapPin,
  Minus,
  Phone,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Tag,
  Truck,
  User,
  X,
} from "lucide-react";
import { formatBdt } from "@/lib/utils/format";
import { SafeImage } from "@/components/storefront/SafeImage";
import { useStorefront } from "@/components/storefront/StorefrontProviders";
import { ArrowRightLogo } from "@/components/storefront/PaymentLogos";

interface ShippingZoneDto {
  id: string;
  name: string;
  code: string;
  isDefault: boolean;
  methods: Array<{
    id: string;
    name: string;
    fee: string | number;
    freeShippingMin?: string | number | null;
    estimatedDays: string | null;
  }>;
}

interface SavedAddressDto {
  id: string;
  label: string;
  recipientName: string;
  phone: string;
  addressLine: string;
  city: string;
  area: string | null;
}

const CARD_CLASS =
  "rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_12px_32px_-16px_rgba(15,23,42,0.18)] sm:p-6";
const INPUT_CLASS =
  "h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-4 text-sm font-medium text-slate-900 placeholder:text-slate-400 transition-all focus:border-[#F05C4F] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#F05C4F]/10";
const INPUT_ICON_CLASS =
  "h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-11 pr-4 text-sm font-medium text-slate-900 placeholder:text-slate-400 transition-all focus:border-[#F05C4F] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#F05C4F]/10";
const LABEL_CLASS = "mb-1.5 block text-[13px] font-semibold text-slate-700";

export default function CheckoutPage() {
  const router = useRouter();
  const {
    items,
    summary,
    cartLoading,
    customer,
    updateCartItem,
    removeCartItem,
    refreshCart,
    notify,
  } = useStorefront();

  const [zones, setZones] = useState<ShippingZoneDto[]>([]);
  const [savedAddresses, setSavedAddresses] = useState<SavedAddressDto[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);
  const [selectedZoneId, setSelectedZoneId] = useState("");
  const [selectedMethodId, setSelectedMethodId] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<
    "COD" | "BKASH" | "SSLCOMMERZ" | "NAGAD"
  >("COD");

  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [shippingAddress, setShippingAddress] = useState("");
  const [customerNote, setCustomerNote] = useState("");

  const [couponOpen, setCouponOpen] = useState(false);
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null);
  const [quoteTotals, setQuoteTotals] = useState({
    subtotal: summary.subtotal,
    productDiscount: summary.productDiscount,
    couponDiscount: 0,
    shippingFee: 0,
    totalAmount: summary.total,
  });

  const [placingOrder, setPlacingOrder] = useState(false);
  const [paymentMode, setPaymentMode] = useState<"sandbox" | "live" | null>(
    null
  );
  const [simulatedProviders, setSimulatedProviders] = useState<string[]>([]);

  useEffect(() => {
    if (customer) {
      setCustomerName((prev) => prev || customer.name);
      setCustomerPhone((prev) => prev || customer.phone);
      setCustomerEmail((prev) => prev || customer.email || "");

      fetch("/api/account/profile", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((json) => {
          if (json?.success && Array.isArray(json.data?.addresses)) {
            setSavedAddresses(json.data.addresses);
          }
        })
        .catch(() => {});
    }
  }, [customer]);

  // Load shipping zones (Inside Dhaka / Outside Dhaka ...) and preselect the default
  useEffect(() => {
    fetch("/api/storefront/bootstrap", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json?.success && Array.isArray(json.data?.shippingZones)) {
          const zList: ShippingZoneDto[] = json.data.shippingZones;
          setZones(zList);
          const def =
            zList.find((z) => z.isDefault) ??
            zList.find((z) => z.code === "INSIDE_DHAKA") ??
            zList[0];
          if (def) {
            setSelectedZoneId(def.id);
            if (def.methods[0]) setSelectedMethodId(def.methods[0].id);
          }
        }
        if (json?.success && json.data?.payment?.mode) {
          setPaymentMode(json.data.payment.mode === "live" ? "live" : "sandbox");
          setSimulatedProviders(
            Array.isArray(json.data.payment.simulatedProviders)
              ? json.data.payment.simulatedProviders
              : []
          );
        }
      })
      .catch(() => {});
  }, []);

  // Surface gateway failures that come back as ?paymentError=...
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const code = params.get("paymentError");
    if (!code) return;

    const messages: Record<string, string> = {
      cancelled: "Payment was cancelled. Your order is saved — you can try again.",
      verification_failed:
        "We could not verify that payment. Please try again or contact support.",
      not_found: "We could not find that order. Please contact support.",
      payment_missing: "No payment record found for that order.",
      not_simulated: "That payment cannot be settled in sandbox mode.",
      sandbox_disabled: "Sandbox payments are disabled on this store.",
    };

    notify(messages[code] ?? "Payment could not be completed.", "error");

    params.delete("paymentError");
    const qs = params.toString();
    window.history.replaceState(
      {},
      "",
      `${window.location.pathname}${qs ? `?${qs}` : ""}`
    );
  }, [notify]);

  const selectedItems = useMemo(() => items.filter((i) => i.selected), [items]);
  const selectedItemsPayload = useMemo(
    () =>
      selectedItems.map((i) => ({
        variantId: i.variantId,
        quantity: i.quantity,
      })),
    [selectedItems]
  );
  const activeZone = zones.find((z) => z.id === selectedZoneId);

  const fetchQuote = useCallback(
    async (
      zoneId: string,
      methodId: string,
      code: string | null,
      quoteItems: Array<{ variantId: string; quantity: number }>
    ) => {
      if (!zoneId || quoteItems.length === 0) return;
      const res = await fetch("/api/checkout/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shippingZoneId: zoneId,
          shippingMethodId: methodId || undefined,
          couponCode: code,
          items: quoteItems,
        }),
      });
      const json = await res.json();
      if (res.ok && json.success && json.data?.totals) {
        setQuoteTotals(json.data.totals);
        if (code && json.data.coupon) {
          setAppliedCoupon(json.data.coupon.code);
        }
      } else if (code) {
        setAppliedCoupon(null);
        notify(json.error?.message || "Invalid coupon code", "error");
      }
    },
    [notify]
  );

  useEffect(() => {
    if (selectedZoneId && selectedItemsPayload.length > 0) {
      void fetchQuote(
        selectedZoneId,
        selectedMethodId,
        appliedCoupon,
        selectedItemsPayload
      );
    }
  }, [selectedZoneId, selectedMethodId, appliedCoupon, selectedItemsPayload, fetchQuote]);

  async function handleApplyCoupon(e: React.FormEvent) {
    e.preventDefault();
    if (!couponInput.trim() || !selectedZoneId) return;
    await fetchQuote(
      selectedZoneId,
      selectedMethodId,
      couponInput.trim().toUpperCase(),
      selectedItemsPayload
    );
  }

  async function handlePlaceOrder(e: React.FormEvent) {
    e.preventDefault();
    if (selectedItems.length === 0 || !selectedZoneId) return;

    setPlacingOrder(true);
    try {
      const res = await fetch("/api/checkout/place-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName,
          customerPhone,
          customerEmail: customerEmail || undefined,
          shippingAddress,
          shippingZoneId: selectedZoneId,
          shippingMethodId: selectedMethodId || undefined,
          paymentMethod,
          couponCode: appliedCoupon,
          customerNote: customerNote || undefined,
          items: selectedItems.map((i) => ({
            variantId: i.variantId,
            quantity: i.quantity,
          })),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        notify(json.error?.message || "Unable to place order", "error");
        return;
      }

      await refreshCart();

      const redirectUrl = json.data?.paymentAction?.redirectUrl;
      if (redirectUrl) {
        window.location.href = redirectUrl;
        return;
      }

      router.push(`/order-success/${json.data.order.orderNumber}`);
    } catch {
      notify("Network error while placing order", "error");
    } finally {
      setPlacingOrder(false);
    }
  }

  if (!cartLoading && selectedItems.length === 0) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <div className="rounded-3xl border border-slate-200 bg-white p-10 shadow-sm">
          <div className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-full bg-slate-100">
            <ShoppingBag className="h-8 w-8 text-slate-400" />
          </div>
          <h1 className="text-2xl font-black text-slate-900">
            No items selected for checkout
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Add products to your cart before proceeding to checkout.
          </p>
          <Link
            href="/products"
            className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-[#F05C4F] to-[#ff6a5b] px-6 py-3 text-sm font-bold text-white shadow-lg shadow-[#F05C4F]/25 transition-all hover:-translate-y-0.5 hover:shadow-xl"
          >
            Browse Products
          </Link>
        </div>
      </div>
    );
  }

  const totalCount = selectedItems.reduce((s, i) => s + i.quantity, 0);

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-white">
      <div className="mx-auto max-w-[1320px] px-3 py-6 sm:px-6 md:py-10 lg:px-8">
        {/* Header */}
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <Link
              href="/cart"
              className="grid h-10 w-10 place-items-center rounded-2xl border border-slate-200 bg-white text-slate-600 shadow-sm transition hover:border-slate-300 hover:text-slate-900"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <h1 className="text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">
                Checkout
              </h1>
              <p className="mt-0.5 text-sm text-slate-500">
                Review your details and confirm your order
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-100 bg-emerald-50 px-3.5 py-1.5 text-xs font-semibold text-emerald-700">
              <ShieldCheck className="h-4 w-4" />
              SSL Secured Checkout
            </div>
            {paymentMode === "sandbox" && (
              <div className="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-3.5 py-1.5 text-xs font-semibold text-amber-800">
                <FlaskConical className="h-4 w-4" />
                Sandbox / Test Mode
              </div>
            )}
          </div>
        </div>

        {/* Progress */}
        <ol className="mb-7 flex items-center gap-2 text-[11px] font-bold sm:gap-3 sm:text-xs">
          <li className="flex items-center gap-1.5 text-[#128C7E]">
            <span className="grid h-6 w-6 place-items-center rounded-full bg-[#128C7E] text-white">
              <CheckCircle2 className="h-3.5 w-3.5" />
            </span>
            <span className="hidden sm:inline">Cart</span>
          </li>
          <li className="h-px flex-1 bg-slate-200" />
          <li className="flex items-center gap-1.5 text-slate-900">
            <span className="grid h-6 w-6 place-items-center rounded-full bg-gradient-to-br from-[#F05C4F] to-[#ff7a6e] text-white">
              2
            </span>
            <span className="hidden sm:inline">Information</span>
          </li>
          <li className="h-px flex-1 bg-slate-200" />
          <li className="flex items-center gap-1.5 text-slate-400">
            <span className="grid h-6 w-6 place-items-center rounded-full border border-slate-200 bg-white text-slate-400">
              3
            </span>
            <span className="hidden sm:inline">Payment</span>
          </li>
        </ol>

        <form
          onSubmit={handlePlaceOrder}
          className="grid grid-cols-1 gap-6 lg:grid-cols-[1.35fr_0.85fr] lg:items-start xl:gap-8"
        >
          {/* Left Column */}
          <div className="space-y-6">
            {savedAddresses.length > 0 && (
              <div className={CARD_CLASS}>
                <div className="mb-3 flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-[#128C7E]" />
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Saved Addresses
                  </p>
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {savedAddresses.map((addr) => {
                    const active = selectedAddressId === addr.id;
                    return (
                      <button
                        key={addr.id}
                        type="button"
                        onClick={() => {
                          setSelectedAddressId(addr.id);
                          setCustomerName(addr.recipientName);
                          setCustomerPhone(addr.phone);
                          setShippingAddress(addr.addressLine);
                        }}
                        className={`flex items-start justify-between gap-2 rounded-2xl border p-3.5 text-left transition-all duration-200 ${
                          active
                            ? "border-[#128C7E] bg-[#128C7E]/5 ring-1 ring-[#128C7E]/30"
                            : "border-slate-200 bg-slate-50/50 hover:border-[#128C7E]/40 hover:bg-white"
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900">
                            {addr.label} &bull; {addr.city}
                          </p>
                          <p className="mt-0.5 truncate text-[11px] text-slate-500">
                            {addr.addressLine}
                          </p>
                        </div>
                        {active && (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#128C7E]" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Step 1: Contact & Address */}
            <div className={CARD_CLASS}>
              <div className="mb-5 flex items-center gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-[#F05C4F] to-[#ff8a7a] text-sm font-bold text-white shadow-sm">
                  1
                </span>
                <div>
                  <h2 className="text-base font-bold text-slate-900 sm:text-lg">
                    Contact &amp; Delivery Address
                  </h2>
                  <p className="text-xs text-slate-500">
                    Where should we deliver your order?
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className={LABEL_CLASS}>Full Name *</label>
                  <div className="relative">
                    <User className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
                    <input
                      type="text"
                      required
                      placeholder="Enter your full name"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      className={INPUT_ICON_CLASS}
                    />
                  </div>
                </div>

                <div>
                  <label className={LABEL_CLASS}>Phone Number *</label>
                  <div className="relative">
                    <Phone className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
                    <input
                      type="tel"
                      required
                      placeholder="01XXXXXXXXX"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      className={INPUT_ICON_CLASS}
                    />
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className={LABEL_CLASS}>
                    Email <span className="font-normal text-slate-400">(Optional — for order &amp; status notifications)</span>
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
                    <input
                      type="email"
                      placeholder="you@example.com"
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      className={INPUT_ICON_CLASS}
                    />
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className={LABEL_CLASS}>Street / House Address *</label>
                  <textarea
                    required
                    rows={3}
                    placeholder="House, Road, Flat/Floor, Landmark..."
                    value={shippingAddress}
                    onChange={(e) => setShippingAddress(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 transition-all focus:border-[#F05C4F] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#F05C4F]/10"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className={LABEL_CLASS}>
                    Order Notes <span className="font-normal text-slate-400">(Optional)</span>
                  </label>
                  <input
                    type="text"
                    placeholder="Delivery instructions..."
                    value={customerNote}
                    onChange={(e) => setCustomerNote(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
              </div>
            </div>

            {/* Step 2: Delivery Option */}
            <div className={CARD_CLASS}>
              <div className="mb-5 flex items-center gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-[#128C7E] to-[#1fb6a4] text-sm font-bold text-white shadow-sm">
                  2
                </span>
                <div>
                  <h2 className="text-base font-bold text-slate-900 sm:text-lg">
                    Delivery Option
                  </h2>
                  <p className="text-xs text-slate-500">
                    Choose where you are located
                  </p>
                </div>
              </div>

              {zones.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">
                  Loading delivery options…
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {zones.map((zone) => {
                    const method = zone.methods[0];
                    const fee = method ? Number(method.fee) : 0;
                    const active = selectedZoneId === zone.id;
                    return (
                      <button
                        key={zone.id}
                        type="button"
                        onClick={() => {
                          setSelectedZoneId(zone.id);
                          setSelectedMethodId(zone.methods[0]?.id ?? "");
                        }}
                        className={`group relative flex items-start gap-3 rounded-2xl border-2 p-4 text-left transition-all duration-200 active:scale-[0.99] ${
                          active
                            ? "border-[#128C7E] bg-[#128C7E]/5 shadow-sm"
                            : "border-slate-200 bg-white hover:border-slate-300 hover:shadow-sm"
                        }`}
                      >
                        <span
                          className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl transition-colors ${
                            active
                              ? "bg-[#128C7E] text-white"
                              : "bg-slate-100 text-slate-500 group-hover:bg-slate-200"
                          }`}
                        >
                          <Truck className="h-5 w-5" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-bold text-slate-900">
                              {zone.name}
                            </span>
                            {active && (
                              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#128C7E]" />
                            )}
                          </div>
                          <span className="mt-0.5 block text-[11px] text-slate-500">
                            {method?.estimatedDays || "Standard delivery"}
                          </span>
                          <span className="mt-1 inline-block text-xs font-bold text-[#128C7E]">
                            {fee === 0 ? "Free delivery" : formatBdt(fee)}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Step 3: Payment Method */}
            <div className={CARD_CLASS}>
              <div className="mb-5 flex items-center gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-slate-800 to-slate-600 text-sm font-bold text-white shadow-sm">
                  3
                </span>
                <div>
                  <h2 className="text-base font-bold text-slate-900 sm:text-lg">
                    Payment Method
                  </h2>
                  <p className="text-xs text-slate-500">
                    Pay on delivery or securely online
                  </p>
                </div>
              </div>

              {paymentMode === "sandbox" && (
                <div className="mb-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2">
                  <FlaskConical className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                  <p className="text-[11px] leading-relaxed text-amber-800">
                    Online payments are in <b>test mode</b> right now — no real
                    money is charged. You will see a simulated gateway screen.
                  </p>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {[
                  {
                    id: "COD" as const,
                    label: "Cash on Delivery",
                    sub: "Pay cash at your doorstep",
                    logo: null,
                    color: "text-[#128C7E]",
                    bg: "bg-[#E6F4F1]",
                  },
                  {
                    id: "BKASH" as const,
                    label: "bKash",
                    sub: "Fast mobile wallet payment",
                    logo: "/payments/bkash.svg",
                    color: "",
                    bg: "bg-white",
                  },
                  {
                    id: "SSLCOMMERZ" as const,
                    label: "SSLCommerz",
                    sub: "Cards, Mobile & Net Banking",
                    logo: "/payments/sslcommerz.svg",
                    color: "",
                    bg: "bg-white",
                  },
                  {
                    id: "NAGAD" as const,
                    label: "Nagad",
                    sub: "Instant digital checkout",
                    logo: "/payments/nagad.svg",
                    color: "",
                    bg: "bg-white",
                  },
                ].map((pm) => {
                  const active = paymentMethod === pm.id;
                  return (
                    <button
                      key={pm.id}
                      type="button"
                      onClick={() => setPaymentMethod(pm.id)}
                      className={`relative flex items-center gap-3 rounded-2xl border-2 p-3.5 text-left transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.99] ${
                        active
                          ? "border-[#128C7E] bg-[#128C7E]/5 shadow-md shadow-[#128C7E]/10"
                          : "border-slate-200 bg-white hover:border-slate-300 hover:shadow-sm"
                      }`}
                    >
                      {pm.id !== "COD" && simulatedProviders.includes(pm.id) && (
                        <span className="absolute -top-2 right-2 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-amber-700">
                          Test
                        </span>
                      )}
                      <span
                        className={`flex h-11 w-[104px] shrink-0 items-center justify-center rounded-xl border border-slate-100 px-1.5 ${pm.bg}`}
                      >
                        {pm.logo ? (
                          <img
                            src={pm.logo}
                            alt={pm.label}
                            className="h-8 w-full object-contain"
                          />
                        ) : (
                          <Banknote className={`h-6 w-6 ${pm.color}`} />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <span className="block text-sm font-bold text-slate-900">
                          {pm.label}
                        </span>
                        <span className="block text-[11px] text-slate-500">
                          {pm.sub}
                        </span>
                      </div>
                      {active && (
                        <CheckCircle2 className="h-5 w-5 shrink-0 text-[#128C7E]" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Column: Sticky Order Summary */}
          <aside className="lg:sticky lg:top-24">
            <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04),0_16px_40px_-20px_rgba(15,23,42,0.25)]">
              <div className="border-b border-slate-100 bg-gradient-to-br from-slate-50 to-white px-5 py-4 sm:px-6">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-black tracking-tight text-slate-900">
                    Order Summary
                  </h2>
                  <span className="rounded-full bg-slate-900 px-2.5 py-0.5 text-[11px] font-bold text-white">
                    {totalCount} {totalCount === 1 ? "Item" : "Items"}
                  </span>
                </div>
              </div>

              <div className="px-5 py-5 sm:px-6">
                <div className="max-h-[320px] space-y-3 overflow-y-auto pr-1">
                  {selectedItems.map((item) => {
                    const reg = Number(item.variant.regularPrice);
                    const sale = Number(item.variant.salePrice);
                    const maxStock =
                      item.variant.inventory?.quantityOnHand ?? item.quantity;

                    return (
                      <div
                        key={item.id}
                        className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/50 p-3 transition-colors hover:bg-white"
                      >
                        <div className="flex min-w-0 gap-3">
                          <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-white">
                            <SafeImage
                              src={item.variant.product.images[0]?.url}
                              alt={item.variant.product.title}
                              className="h-full w-full object-contain p-1"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="line-clamp-2 text-xs font-bold text-slate-900">
                              {item.variant.product.title}
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-500">
                              {item.variant.title}
                            </p>
                            <div className="mt-2 flex flex-wrap items-center gap-2">
                              <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white">
                                <button
                                  type="button"
                                  onClick={() =>
                                    void updateCartItem(item.id, {
                                      quantity: Math.max(0, item.quantity - 1),
                                    })
                                  }
                                  aria-label="Decrease quantity"
                                  className="flex h-6 w-6 items-center justify-center rounded-l-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-[#F05C4F]"
                                >
                                  <Minus className="h-3 w-3" />
                                </button>
                                <span className="px-2 text-xs font-bold text-slate-900">
                                  {item.quantity}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void updateCartItem(item.id, {
                                      quantity: Math.min(maxStock, item.quantity + 1),
                                    })
                                  }
                                  aria-label="Increase quantity"
                                  className="flex h-6 w-6 items-center justify-center rounded-r-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-[#128C7E]"
                                >
                                  <Plus className="h-3 w-3" />
                                </button>
                              </div>
                              <span className="text-sm font-extrabold text-[#F05C4F]">
                                {formatBdt(sale * item.quantity)}
                              </span>
                              {reg > sale && (
                                <span className="text-[11px] text-slate-400 line-through">
                                  {formatBdt(reg * item.quantity)}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => void removeCartItem(item.id)}
                          aria-label="Remove item"
                          className="rounded-lg p-1 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>

                {/* Coupon */}
                <div className="mt-4 border-t border-slate-100 pt-4">
                  {appliedCoupon ? (
                    <div className="flex items-center justify-between rounded-xl border border-[#128C7E]/30 bg-[#128C7E]/5 px-3 py-2 text-xs">
                      <span className="inline-flex items-center gap-1.5 font-bold text-[#128C7E]">
                        <Tag className="h-3.5 w-3.5" />
                        <span>Coupon Applied: {appliedCoupon}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setAppliedCoupon(null);
                          setCouponInput("");
                        }}
                        aria-label="Remove coupon"
                        className="text-slate-500 hover:text-red-600"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => setCouponOpen((o) => !o)}
                        className="flex items-center gap-1.5 text-xs font-bold text-[#128C7E] hover:underline"
                      >
                        <Tag className="h-3.5 w-3.5" />
                        <span>Have a promo / coupon code?</span>
                      </button>

                      {couponOpen && (
                        <div className="mt-2.5 flex gap-2">
                          <input
                            type="text"
                            placeholder="Enter promo code"
                            value={couponInput}
                            onChange={(e) => setCouponInput(e.target.value)}
                            className="h-10 flex-1 rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-xs font-medium uppercase transition-all focus:border-[#F05C4F] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#F05C4F]/10"
                          />
                          <button
                            type="button"
                            onClick={handleApplyCoupon}
                            className="h-10 rounded-xl bg-[#128C7E] px-4 text-xs font-bold text-white transition-colors hover:bg-[#0e7367]"
                          >
                            Apply
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>

                {/* Totals */}
                <div className="mt-4 space-y-2.5 border-t border-slate-100 pt-4 text-sm">
                  <div className="flex justify-between text-slate-600">
                    <span>Subtotal</span>
                    <span className="font-semibold text-slate-900">
                      {formatBdt(quoteTotals.subtotal)}
                    </span>
                  </div>
                  {quoteTotals.productDiscount > 0 && (
                    <div className="flex justify-between text-slate-600">
                      <span>Product Discount</span>
                      <span className="font-semibold text-[#128C7E]">
                        − {formatBdt(quoteTotals.productDiscount)}
                      </span>
                    </div>
                  )}
                  {quoteTotals.couponDiscount > 0 && (
                    <div className="flex justify-between text-[#128C7E]">
                      <span>Coupon ({appliedCoupon})</span>
                      <span className="font-semibold">
                        − {formatBdt(quoteTotals.couponDiscount)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between text-slate-600">
                    <span className="flex flex-col">
                      <span>Delivery Charge</span>
                      {activeZone && (
                        <span className="text-[11px] font-medium text-slate-400">
                          {activeZone.name}
                        </span>
                      )}
                    </span>
                    {quoteTotals.shippingFee === 0 ? (
                      <span className="self-start rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-[#128C7E]">
                        FREE
                      </span>
                    ) : (
                      <span className="font-semibold text-slate-900">
                        {formatBdt(quoteTotals.shippingFee)}
                      </span>
                    )}
                  </div>

                  <div className="mt-1 flex items-center justify-between rounded-2xl bg-slate-50 px-3.5 py-3">
                    <span className="text-sm font-bold text-slate-900">
                      Total Payable
                    </span>
                    <span className="text-xl font-black text-[#F05C4F]">
                      {formatBdt(quoteTotals.totalAmount)}
                    </span>
                  </div>
                </div>

                <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
                  <Link
                    href="/cart"
                    className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-slate-200 px-4 py-3 text-xs font-bold text-slate-600 transition-colors hover:border-slate-300 hover:bg-slate-50"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>Back to Cart</span>
                  </Link>

                  <button
                    type="submit"
                    disabled={placingOrder}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#F05C4F] to-[#ff6a5b] px-6 py-3 text-sm font-bold text-white shadow-lg shadow-[#F05C4F]/25 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-[#F05C4F]/30 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
                  >
                    {placingOrder ? (
                      "Placing Order..."
                    ) : (
                      <>
                        <ArrowRightLogo className="h-4 w-4 shrink-0" />
                        Confirm Order
                      </>
                    )}
                  </button>
                </div>

                <div className="mt-4 flex items-center justify-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-[11px] font-medium text-slate-500">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-[#128C7E]" />
                  <span>100% Authentic Products • Safe Packaging &amp; Support</span>
                </div>
              </div>
            </div>
          </aside>
        </form>
      </div>
    </div>
  );
}
