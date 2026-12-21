"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  CheckCircle2,
  Edit2,
  Home,
  Mail,
  MapPin,
  Minus,
  Phone,
  Plus,
  Scale,
  ShieldCheck,
  ShoppingBag,
  Tag,
  Trash2,
  Truck,
  User,
  X,
} from "lucide-react";
import {
  ADDRESS_LABELS,
  DHAKA_AREAS,
  OUTSIDE_DHAKA_CITIES,
  formatWeight,
  inferZoneCodeFromCity,
  resolveZoneForAddress,
  type DeliveryRegionCode,
} from "@/lib/shipping/weight-and-location";
import { isValidBdPhone } from "@/lib/sms/otp-provider";
import { formatBdt } from "@/lib/utils/format";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { AddressFormModal } from "@/components/storefront/AddressFormModal";
import {
  ArrowRightLogo,
  BkashBrandLogo,
  CodBrandLogo,
  SslcommerzBrandLogo,
} from "@/components/storefront/PaymentLogos";
import { SafeImage } from "@/components/storefront/SafeImage";
import { PhoneOtpAuthCard } from "@/components/storefront/PhoneOtpAuthCard";
import {
  useStorefront,
  type CustomerSessionDto,
  type SavedAddressDto,
} from "@/components/storefront/StorefrontProviders";

interface ShippingMethodDto {
  id: string;
  name: string;
  fee: string | number;
  baseWeightGrams?: number;
  weightStepGrams?: number;
  extraWeightFee?: string | number;
  maxWeightGrams?: number | null;
  freeShippingMin?: string | number | null;
  estimatedDays: string | null;
}

interface ShippingZoneDto {
  id: string;
  name: string;
  code: string;
  isDefault: boolean;
  methods: ShippingMethodDto[];
}

const CARD_CLASS =
  "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6";
const INPUT_CLASS =
  "h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-[15px] font-medium text-slate-900 placeholder:text-slate-500 transition-colors focus:border-[#128C7E] focus:outline-none focus:ring-3 focus:ring-[#128C7E]/15";
const INPUT_ICON_CLASS =
  "h-12 w-full rounded-xl border border-slate-300 bg-white pl-11 pr-4 text-[15px] font-medium text-slate-900 placeholder:text-slate-500 transition-colors focus:border-[#128C7E] focus:outline-none focus:ring-3 focus:ring-[#128C7E]/15";
const LABEL_CLASS = "mb-1.5 block text-sm font-semibold text-slate-800";

function AddressLabelIcon({ label }: { label: string }) {
  if (label === "Home") return <Home className="h-3.5 w-3.5" />;
  if (label === "Office") return <Building2 className="h-3.5 w-3.5" />;
  if (label === "Hometown") return <MapPin className="h-3.5 w-3.5" />;
  return <Tag className="h-3.5 w-3.5" />;
}

export default function CheckoutPage() {
  const router = useRouter();
  const { locale, t, tLabel } = useLocale();
  const {
    items,
    summary,
    cartLoading,
    customer,
    deliveryLocation,
    savedAddresses,
    addressesLoaded,
    setDeliveryLocation,
    refreshAddresses,
    saveGuestAddresses,
    updateCartItem,
    removeCartItem,
    refreshCart,
    refreshAuth,
    notify,
  } = useStorefront();

  const [zones, setZones] = useState<ShippingZoneDto[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);
  const [selectedZoneId, setSelectedZoneId] = useState("");
  const [selectedMethodId, setSelectedMethodId] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<
    "COD" | "BKASH" | "SSLCOMMERZ" | "NAGAD"
  >("COD");

  const [addressLabel, setAddressLabel] = useState<string>("Home");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [shippingCity, setShippingCity] = useState("");
  const [shippingArea, setShippingArea] = useState("");
  const [shippingAddress, setShippingAddress] = useState("");
  const [customerNote, setCustomerNote] = useState("");
  const [saveAddressOnOrder, setSaveAddressOnOrder] = useState(false);

  const [addrModalOpen, setAddrModalOpen] = useState(false);
  const [editingAddress, setEditingAddress] = useState<SavedAddressDto | null>(
    null
  );
  const [inlineFormOpen, setInlineFormOpen] = useState(false);
  const [extraOptionsOpen, setExtraOptionsOpen] = useState(false);

  const [couponOpen, setCouponOpen] = useState(false);
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [quoteTotals, setQuoteTotals] = useState({
    subtotal: summary.subtotal,
    productDiscount: summary.productDiscount,
    couponDiscount: 0,
    baseShippingFee: 0,
    weightSurcharge: 0,
    shippingFee: 0,
    totalWeightGrams: 0,
    totalAmount: summary.total,
  });

  const [placingOrder, setPlacingOrder] = useState(false);
  const [otpModalOpen, setOtpModalOpen] = useState(false);

  const initialAddressAppliedRef = useRef(false);

  const applyZoneForCity = useCallback(
    (cityValue: string, zoneList: ShippingZoneDto[]) => {
      if (!zoneList.length || !cityValue.trim()) {
        setSelectedZoneId("");
        setSelectedMethodId("");
        return;
      }
      const matched = resolveZoneForAddress(zoneList, cityValue);
      if (matched) {
        setSelectedZoneId(matched.id);
        setSelectedMethodId((prevMethod) => {
          if (matched.methods.some((m) => m.id === prevMethod)) return prevMethod;
          return matched.methods[0]?.id ?? "";
        });
      }
    },
    []
  );

  const applyAddressToForm = useCallback(
    (addr: SavedAddressDto, zoneList: ShippingZoneDto[]) => {
      setSelectedAddressId(addr.id);
      setAddressLabel(addr.label || "Home");
      setCustomerName(
        addr.recipientName &&
          !/^Customer \d{4}$/.test(addr.recipientName.trim())
          ? addr.recipientName
          : ""
      );
      setCustomerPhone(addr.phone);
      setShippingAddress(addr.addressLine);
      setShippingCity(addr.city || "");
      setShippingArea(addr.area ?? "");
      applyZoneForCity(addr.city || "", zoneList);
    },
    [applyZoneForCity]
  );

  // Load shipping zones (do not pre-fill any default address or name unless user selects one)
  useEffect(() => {
    fetch("/api/storefront/bootstrap", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json?.success && Array.isArray(json.data?.shippingZones)) {
          const zList: ShippingZoneDto[] = json.data.shippingZones;
          setZones(zList);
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
  const applyRegionSelection = useCallback(
    (region: DeliveryRegionCode) => {
      const matched = resolveZoneForAddress(zones, undefined, region);
      if (matched) {
        setSelectedZoneId(matched.id);
        setSelectedMethodId(matched.methods[0]?.id ?? "");
      }
      if (region === "INSIDE_DHAKA") {
        setShippingCity("Dhaka");
      } else if (
        !shippingCity.trim() ||
        inferZoneCodeFromCity(shippingCity) === "INSIDE_DHAKA"
      ) {
        setShippingCity("");
      }
    },
    [zones, shippingCity]
  );

  const activeZone = zones.find((z) => z.id === selectedZoneId);
  const activeMethod =
    activeZone?.methods.find((m) => m.id === selectedMethodId) ??
    activeZone?.methods[0];
  const deliveryRegion: DeliveryRegionCode | null = activeZone
    ? activeZone.code.toUpperCase() === "INSIDE_DHAKA"
      ? "INSIDE_DHAKA"
      : "OUTSIDE_DHAKA"
    : shippingCity.trim()
      ? inferZoneCodeFromCity(shippingCity)
      : null;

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
        setQuoteError(null);
        setQuoteTotals(json.data.totals);
        if (code && json.data.coupon) {
          setAppliedCoupon(json.data.coupon.code);
        }
      } else {
        const msg = json.error?.message || "Unable to calculate delivery quote";
        if (code) {
          setAppliedCoupon(null);
          notify(msg, "error");
        } else {
          setQuoteError(msg);
        }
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
      return;
    }

    const subtotal = selectedItems.reduce(
      (sum, item) => sum + Number(item.variant.regularPrice) * item.quantity,
      0
    );
    const saleSubtotal = selectedItems.reduce(
      (sum, item) => sum + Number(item.variant.salePrice) * item.quantity,
      0
    );
    const totalWeightGrams = selectedItems.reduce(
      (sum, item) =>
        sum +
        Math.max(
          0,
          item.variant.weightGrams ?? item.variant.product.weightGrams ?? 0
        ) *
          item.quantity,
      0
    );
    setQuoteTotals({
      subtotal,
      productDiscount: Math.max(0, subtotal - saleSubtotal),
      couponDiscount: 0,
      baseShippingFee: 0,
      weightSurcharge: 0,
      shippingFee: 0,
      totalWeightGrams,
      totalAmount: saleSubtotal,
    });
  }, [
    selectedZoneId,
    selectedMethodId,
    appliedCoupon,
    selectedItemsPayload,
    selectedItems,
    fetchQuote,
  ]);

  async function handleApplyCoupon(e: React.FormEvent) {
    e.preventDefault();
    if (!couponInput.trim()) return;
    if (!selectedZoneId) {
      notify("Please select your delivery city or region first", "error");
      return;
    }
    await fetchQuote(
      selectedZoneId,
      selectedMethodId,
      couponInput.trim().toUpperCase(),
      selectedItemsPayload
    );
  }

  async function handleDeleteSavedAddress(id: string) {
    if (customer) {
      const res = await fetch("/api/account/addresses", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      if (res.ok) {
        await refreshAddresses();
        if (selectedAddressId === id) {
          setSelectedAddressId(null);
        }
        notify("Address removed");
      }
    } else {
      const nextList = savedAddresses.filter((a) => a.id !== id);
      saveGuestAddresses(nextList);
      if (selectedAddressId === id) {
        setSelectedAddressId(null);
      }
      notify("Address removed");
    }
  }

  async function persistCheckoutAddressIfNeeded() {
    if (!saveAddressOnOrder) return;
    const trimmedName = customerName.trim();
    const trimmedPhone = customerPhone.trim();
    const trimmedAddr = shippingAddress.trim();
    const trimmedCity = shippingCity.trim() || "Dhaka";
    const trimmedArea = shippingArea.trim() || null;

    if (!trimmedName || !trimmedPhone || !trimmedAddr) return;

    const selected = savedAddresses.find((a) => a.id === selectedAddressId);
    const unchanged =
      selected &&
      selected.label === addressLabel &&
      selected.recipientName === trimmedName &&
      selected.phone === trimmedPhone &&
      selected.addressLine === trimmedAddr &&
      selected.city === trimmedCity &&
      (selected.area ?? null) === trimmedArea;

    if (unchanged) return;

    if (customer) {
      const method = selected ? "PATCH" : "POST";
      const res = await fetch("/api/account/addresses", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(selected ? { id: selected.id } : {}),
          label: addressLabel || "Home",
          recipientName: trimmedName,
          phone: trimmedPhone,
          addressLine: trimmedAddr,
          city: trimmedCity,
          area: trimmedArea,
          isDefault: false,
        }),
      });
      if (res.ok) {
        const json = await res.json();
        if (json?.success && json.data) {
          setDeliveryLocation({
            region: inferZoneCodeFromCity(json.data.city),
            city: json.data.city,
            area: json.data.area,
            addressId: json.data.id,
            label: json.data.label,
          });
          void refreshAddresses();
        }
      }
    }
  }

  async function submitVerifiedOrder(activeCustomer: CustomerSessionDto) {
    if (selectedItems.length === 0 || !selectedZoneId || quoteError) return;

    setPlacingOrder(true);
    try {
      if (
        (!activeCustomer.name?.trim() ||
          /^Customer \d{4}$/.test(activeCustomer.name)) &&
        customerName.trim().length >= 2
      ) {
        await fetch("/api/account/profile", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: customerName.trim(),
            email: customerEmail.trim(),
          }),
        }).catch(() => {});
      }

      await persistCheckoutAddressIfNeeded().catch(() => {});

      const res = await fetch("/api/checkout/place-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName,
          customerPhone,
          customerEmail: customerEmail || undefined,
          shippingAddress,
          shippingCity: shippingCity.trim() || "Dhaka",
          shippingArea: shippingArea.trim() || undefined,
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

      await Promise.all([refreshCart(), refreshAuth()]);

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

  async function handlePlaceOrder(e: React.FormEvent) {
    e.preventDefault();
    if (selectedItems.length === 0 || quoteError) return;
    if (!shippingCity.trim() || !selectedZoneId) {
      notify("Please select your delivery region and city", "error");
      return;
    }

    if (!customer) {
      if (!isValidBdPhone(customerPhone)) {
        notify(
          "Please enter a valid 11-digit mobile number (e.g. 017XXXXXXXX) to verify with OTP",
          "error"
        );
        return;
      }
      setOtpModalOpen(true);
      return;
    }

    await submitVerifiedOrder(customer);
  }

  if (!cartLoading && selectedItems.length === 0) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <div className="rounded-3xl border border-slate-200 bg-white p-10 shadow-sm">
          <div className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-full bg-slate-100">
            <ShoppingBag className="h-8 w-8 text-slate-400" />
          </div>
          <h1 className="text-2xl font-black text-slate-900">
            {t("checkout.emptyCartTitle")}
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            {t("checkout.emptyCartSub")}
          </p>
          <Link
            href="/products"
            className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-[#F05C4F] to-[#ff6a5b] px-6 py-3 text-sm font-bold text-white shadow-lg shadow-[#F05C4F]/25 transition-all hover:-translate-y-0.5 hover:shadow-xl"
          >
            {t("cart.browseProducts")}
          </Link>
        </div>
      </div>
    );
  }

  const totalCount = selectedItems.reduce((s, i) => s + i.quantity, 0);
  const showInlineForm = !selectedAddressId || inlineFormOpen;

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-24 lg:pb-12">
      <div className="mx-auto max-w-[1240px] px-4 py-6 sm:px-6 md:py-8 lg:px-8">
        {/* Clean Page Header */}
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5">
            <Link
              href="/cart"
              aria-label="Back to cart"
              className="grid h-10 w-10 place-items-center rounded-xl border border-slate-300 bg-white text-slate-700 shadow-2xs transition hover:border-slate-400 hover:text-slate-900"
            >
              <ArrowLeft className="h-4.5 w-4.5" />
            </Link>
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                {t("checkout.title")}
              </h1>
              <p className="mt-0.5 text-sm font-medium text-slate-600">
                {t("checkout.subtitle")}
              </p>
            </div>
          </div>
          <div className="inline-flex items-center gap-2 self-start rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-bold text-emerald-800 sm:self-auto">
            <ShieldCheck className="h-4 w-4 text-[#0F766E]" />
            <span>{t("checkout.sslSecured")}</span>
          </div>
        </div>

        <form
          id="checkout-form"
          onSubmit={handlePlaceOrder}
          className="grid grid-cols-1 gap-6 lg:grid-cols-[1.35fr_0.9fr] lg:items-start xl:gap-8"
        >
          {/* Left Column */}
          <div className="space-y-6">
            {/* Step 1: Delivery Address */}
            <div className={CARD_CLASS}>
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div className="flex items-center gap-3">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-[#F05C4F] text-sm font-bold text-white">
                    1
                  </span>
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">
                      {t("checkout.deliveryInfo")}
                    </h2>
                    <p className="text-sm text-slate-600">
                      {savedAddresses.length > 0
                        ? t("checkout.deliverySubSaved")
                        : t("checkout.deliverySubNew")}
                    </p>
                  </div>
                </div>
                {customer && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingAddress(null);
                      setAddrModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#128C7E] bg-white px-3.5 py-2 text-xs font-bold text-[#128C7E] transition-colors hover:bg-[#128C7E]/5"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{t("checkout.addNewAddress")}</span>
                  </button>
                )}
              </div>

              {savedAddresses.length > 0 && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {savedAddresses.map((addr) => {
                    const active = !inlineFormOpen && selectedAddressId === addr.id;
                    const zoneBadge =
                      inferZoneCodeFromCity(addr.city) === "INSIDE_DHAKA"
                        ? "Inside Dhaka"
                        : "Outside Dhaka";
                    return (
                      <div
                        key={addr.id}
                        className={`relative rounded-2xl border-2 p-3.5 transition-all duration-200 ${
                          active
                            ? "border-[#128C7E] bg-[#128C7E]/5 shadow-sm"
                            : "border-slate-200 bg-slate-50/40 hover:border-[#128C7E]/40 hover:bg-white"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setInlineFormOpen(false);
                            applyAddressToForm(addr, zones);
                            setDeliveryLocation({
                              region: inferZoneCodeFromCity(addr.city),
                              city: addr.city,
                              area: addr.area,
                              addressId: addr.id,
                              label: addr.label,
                            });
                          }}
                          className="block w-full pr-12 text-left"
                        >
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[11px] font-extrabold text-slate-900 shadow-2xs ring-1 ring-slate-200">
                              <AddressLabelIcon label={addr.label} />
                              {addr.label}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                zoneBadge === "Inside Dhaka"
                                  ? "bg-emerald-50 text-[#128C7E]"
                                  : "bg-orange-50 text-[#F05C4F]"
                              }`}
                            >
                              {zoneBadge}
                            </span>
                          </div>
                          <p className="mt-2 text-xs font-bold text-slate-900">
                            {addr.recipientName} &bull; {addr.phone}
                          </p>
                          <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-600">
                            {addr.addressLine}
                            {addr.area ? `, ${addr.area}` : ""}, {addr.city}
                          </p>
                        </button>

                        <div className="absolute right-2.5 top-2.5 flex items-center gap-1">
                          {active && (
                            <CheckCircle2 className="mr-0.5 h-4 w-4 text-[#128C7E]" />
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setEditingAddress(addr);
                              setAddrModalOpen(true);
                            }}
                            aria-label={`Edit ${addr.label} address`}
                            className="rounded-lg p-1 text-slate-400 hover:bg-white hover:text-[#128C7E]"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteSavedAddress(addr.id)}
                            aria-label={`Delete ${addr.label} address`}
                            className="rounded-lg p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Compact optional toggle when using saved address, or full inline form when no saved address */}
              {!showInlineForm ? (
                <div className="mt-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => setExtraOptionsOpen((v) => !v)}
                      className="font-bold text-[#128C7E] hover:underline"
                    >
                      {extraOptionsOpen
                        ? "− Hide delivery note & email"
                        : "+ Add delivery note or email (optional)"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setInlineFormOpen(true)}
                      className="font-semibold text-slate-500 hover:text-slate-800 hover:underline"
                    >
                      Or use a different address
                    </button>
                  </div>

                  {extraOptionsOpen && (
                    <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5 sm:grid-cols-2">
                      <div>
                        <label className={LABEL_CLASS}>
                          Email <span className="font-normal text-slate-400">(Optional)</span>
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
                      <div>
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
                  )}
                </div>
              ) : (
                <div className={savedAddresses.length > 0 ? "mt-5 border-t border-slate-100 pt-5" : ""}>
                  {savedAddresses.length > 0 && (
                    <div className="mb-4 flex items-center justify-between">
                      <p className="text-sm font-bold text-slate-800">
                        Delivery Details
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setInlineFormOpen(false);
                          const fallback =
                            savedAddresses.find((a) => a.id === selectedAddressId) ??
                            savedAddresses[0];
                          if (fallback) applyAddressToForm(fallback, zones);
                        }}
                        className="text-xs font-bold text-[#128C7E] hover:underline"
                      >
                        Use Saved Address
                      </button>
                    </div>
                  )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className={LABEL_CLASS}>{t("checkout.fullName")}</label>
                  <div className="relative">
                    <User className="absolute left-3.5 top-4 h-4 w-4 text-slate-500" />
                    <input
                      type="text"
                      required
                      placeholder={t("checkout.fullNamePlaceholder")}
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      className={INPUT_ICON_CLASS}
                    />
                  </div>
                </div>

                <div>
                  <label className={LABEL_CLASS}>{t("checkout.mobileNumber")}</label>
                  <div className="relative">
                    <Phone className="absolute left-3.5 top-4 h-4 w-4 text-slate-500" />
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

                {/* Delivery Region */}
                <div className="sm:col-span-2">
                  <label className={LABEL_CLASS}>{t("checkout.deliveryRegion")}</label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => applyRegionSelection("INSIDE_DHAKA")}
                      className={`rounded-xl border-2 px-4 py-3 text-left transition-all ${
                        deliveryRegion === "INSIDE_DHAKA"
                          ? "border-[#128C7E] bg-[#E6F4F1]/70 text-[#0F766E]"
                          : "border-slate-300 bg-white text-slate-800 hover:border-slate-400"
                      }`}
                    >
                      <span className="block text-sm font-bold">
                        {t("checkout.insideDhaka")}
                      </span>
                      <span className="mt-0.5 block text-xs text-slate-600">
                        {t("checkout.insideDhakaSub")}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => applyRegionSelection("OUTSIDE_DHAKA")}
                      className={`rounded-xl border-2 px-4 py-3 text-left transition-all ${
                        deliveryRegion === "OUTSIDE_DHAKA"
                          ? "border-[#F05C4F] bg-[#FEF2F2]/70 text-[#C93B2F]"
                          : "border-slate-300 bg-white text-slate-800 hover:border-slate-400"
                      }`}
                    >
                      <span className="block text-sm font-bold">
                        {t("checkout.outsideDhaka")}
                      </span>
                      <span className="mt-0.5 block text-xs text-slate-600">
                        {t("checkout.outsideDhakaSub")}
                      </span>
                    </button>
                  </div>
                </div>

                <div>
                  <label className={LABEL_CLASS}>{t("checkout.cityDistrict")}</label>
                  {deliveryRegion === "INSIDE_DHAKA" ? (
                    <input
                      type="text"
                      required
                      value={shippingCity}
                      onChange={(e) => {
                        setShippingCity(e.target.value);
                        applyZoneForCity(e.target.value, zones);
                      }}
                      className={INPUT_CLASS}
                    />
                  ) : (
                    <>
                      <input
                        type="text"
                        required
                        list="checkout-outside-cities"
                        placeholder={t("checkout.cityPlaceholder")}
                        value={shippingCity}
                        onChange={(e) => {
                          setShippingCity(e.target.value);
                          applyZoneForCity(e.target.value, zones);
                        }}
                        className={INPUT_CLASS}
                      />
                      <datalist id="checkout-outside-cities">
                        {OUTSIDE_DHAKA_CITIES.map((c) => (
                          <option key={c} value={c} />
                        ))}
                      </datalist>
                    </>
                  )}
                </div>

                <div>
                  <label className={LABEL_CLASS}>{t("checkout.areaThana")}</label>
                  <input
                    type="text"
                    list={
                      deliveryRegion === "INSIDE_DHAKA"
                        ? "checkout-dhaka-areas"
                        : undefined
                    }
                    placeholder={
                      deliveryRegion === "INSIDE_DHAKA"
                        ? "e.g. Dhanmondi, Mirpur, Uttara"
                        : "e.g. Sadar, Halishahar"
                    }
                    value={shippingArea}
                    onChange={(e) => setShippingArea(e.target.value)}
                    className={INPUT_CLASS}
                  />
                  {deliveryRegion === "INSIDE_DHAKA" && (
                    <datalist id="checkout-dhaka-areas">
                      {DHAKA_AREAS.map((a) => (
                        <option key={a} value={a} />
                      ))}
                    </datalist>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <label className={LABEL_CLASS}>{t("checkout.streetAddress")}</label>
                  <textarea
                    required
                    rows={2}
                    placeholder={t("checkout.streetPlaceholder")}
                    value={shippingAddress}
                    onChange={(e) => setShippingAddress(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-[15px] font-medium text-slate-900 placeholder:text-slate-500 transition-colors focus:border-[#128C7E] focus:outline-none focus:ring-3 focus:ring-[#128C7E]/15"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1 sm:col-span-2">
                  <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-slate-800">
                    <input
                      type="checkbox"
                      checked={saveAddressOnOrder}
                      onChange={(e) => setSaveAddressOnOrder(e.target.checked)}
                      className="h-4 w-4 accent-[#128C7E]"
                    />
                    <span>
                      {selectedAddressId
                        ? t("checkout.updateAddress")
                        : t("checkout.saveAddress")}
                    </span>
                  </label>

                  <button
                    type="button"
                    onClick={() => setExtraOptionsOpen((v) => !v)}
                    className="text-sm font-semibold text-[#128C7E] hover:underline"
                  >
                    {extraOptionsOpen
                      ? t("checkout.hideEmailNote")
                      : t("checkout.addEmailNote")}
                  </button>
                </div>

                {saveAddressOnOrder && (
                  <div className="sm:col-span-2">
                    <label className={LABEL_CLASS}>{t("checkout.addressLabel")}</label>
                    <div className="flex flex-wrap gap-2">
                      {ADDRESS_LABELS.map((lbl) => {
                        const active = addressLabel === lbl;
                        return (
                          <button
                            key={lbl}
                            type="button"
                            onClick={() => setAddressLabel(lbl)}
                            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors ${
                              active
                                ? "border-[#128C7E] bg-[#E6F4F1] text-[#0F766E]"
                                : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                            }`}
                          >
                            <AddressLabelIcon label={lbl} />
                            <span>{tLabel(lbl)}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {extraOptionsOpen && (
                  <>
                    <div>
                      <label className={LABEL_CLASS}>
                        {t("checkout.email")}{" "}
                        <span className="font-normal text-slate-500">
                          ({t("common.optional")})
                        </span>
                      </label>
                      <div className="relative">
                        <Mail className="absolute left-3.5 top-4 h-4 w-4 text-slate-500" />
                        <input
                          type="email"
                          placeholder="you@example.com"
                          value={customerEmail}
                          onChange={(e) => setCustomerEmail(e.target.value)}
                          className={INPUT_ICON_CLASS}
                        />
                      </div>
                    </div>

                    <div>
                      <label className={LABEL_CLASS}>
                        {t("checkout.orderNotes")}{" "}
                        <span className="font-normal text-slate-500">
                          ({t("common.optional")})
                        </span>
                      </label>
                      <input
                        type="text"
                        placeholder={t("checkout.notesPlaceholder")}
                        value={customerNote}
                        onChange={(e) => setCustomerNote(e.target.value)}
                        className={INPUT_CLASS}
                      />
                    </div>
                  </>
                )}
              </div>
            </div>
              )}

              {activeZone && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#128C7E]/25 bg-[#E6F4F1]/60 px-4 py-3 text-sm">
                  <div className="flex items-center gap-2.5">
                    <Truck className="h-4.5 w-4.5 shrink-0 text-[#0F766E]" />
                    <span className="font-bold text-slate-900">
                      {activeZone.name}
                    </span>
                    {activeMethod?.estimatedDays && (
                      <span className="text-slate-700">
                        • {activeMethod.estimatedDays}
                      </span>
                    )}
                  </div>
                  <span className="font-bold text-[#0F766E]">
                    {quoteTotals.shippingFee === 0
                      ? "FREE Delivery"
                      : `Delivery: ${formatBdt(quoteTotals.shippingFee)}`}
                  </span>
                </div>
              )}

              {quoteError && (
                <div className="mt-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{quoteError}</span>
                </div>
              )}
            </div>

            {/* Step 2: Payment Method */}
            <div className={CARD_CLASS}>
              <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
                <div className="flex items-center gap-3">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-slate-900 text-sm font-bold text-white">
                    2
                  </span>
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">
                      {t("checkout.paymentMethod")}
                    </h2>
                    <p className="text-sm text-slate-600">
                      {t("checkout.paymentSub")}
                    </p>
                  </div>
                </div>
              </div>

              <div
                role="radiogroup"
                aria-label="Payment Method"
                className="flex flex-col divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-300 md:grid md:grid-cols-3 md:gap-3.5 md:divide-y-0 md:overflow-visible md:rounded-none md:border-0"
              >
                {[
                  {
                    id: "COD" as const,
                    label: t("checkout.codTitle"),
                    sub: t("checkout.codSub"),
                    brandLogo: <CodBrandLogo />,
                  },
                  {
                    id: "BKASH" as const,
                    label: t("checkout.bkashTitle"),
                    sub: t("checkout.bkashSub"),
                    brandLogo: <BkashBrandLogo />,
                  },
                  {
                    id: "SSLCOMMERZ" as const,
                    label: t("checkout.sslTitle"),
                    sub: t("checkout.sslSub"),
                    brandLogo: <SslcommerzBrandLogo />,
                  },
                ].map((pm) => {
                  const active = paymentMethod === pm.id;
                  return (
                    <button
                      key={pm.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setPaymentMethod(pm.id)}
                      className={`grid w-full cursor-pointer grid-cols-[auto_1fr_auto] items-center gap-x-3.5 px-4 py-4 text-left transition-all md:grid-cols-[auto_1fr] md:content-between md:items-center md:gap-x-2 md:gap-y-4 md:rounded-2xl md:border-2 md:p-4 ${
                        active
                          ? "bg-[#E6F4F1]/55 md:border-[#0F766E] md:bg-[#E6F4F1]/60 md:shadow-xs"
                          : "bg-white hover:bg-slate-50 md:border-slate-300 md:hover:border-slate-400"
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`col-start-1 row-start-1 grid h-6 w-6 shrink-0 place-items-center rounded-full transition-all md:h-5 md:w-5 ${
                          active
                            ? "bg-[#0F766E]"
                            : "border-2 border-slate-400 bg-white"
                        }`}
                      >
                        {active && (
                          <span className="h-2.5 w-2.5 rounded-full bg-white md:h-2 md:w-2" />
                        )}
                      </span>

                      <div className="col-start-2 row-start-1 min-w-0 md:col-span-2 md:col-start-1 md:row-start-2">
                        <span className="block text-[15px] font-bold text-slate-900">
                          {pm.label}
                        </span>
                        <span className="mt-0.5 block text-xs font-medium leading-snug text-slate-600">
                          {pm.sub}
                        </span>
                      </div>

                      <div className="col-start-3 row-start-1 shrink-0 justify-self-end md:col-start-2 md:row-start-1">
                        {pm.brandLogo}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Column: Sticky Order Summary */}
          <aside className="lg:sticky lg:top-24">
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="border-b border-slate-100 bg-slate-50/70 px-5 py-4 sm:px-6">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-bold text-slate-900">
                    {t("cart.orderSummary")}
                  </h2>
                  <span className="rounded-full bg-slate-900 px-3 py-0.5 text-xs font-bold text-white">
                    {totalCount} {totalCount === 1 ? t("common.item") : t("common.items")}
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
                    const unitWg =
                      item.variant.weightGrams ??
                      item.variant.product.weightGrams ??
                      0;

                    return (
                      <div
                        key={item.id}
                        className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3"
                      >
                        <div className="flex min-w-0 gap-3">
                          <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-white">
                            <SafeImage
                              src={item.variant.product.images[0]?.url}
                              alt={item.variant.product.title}
                              className="h-full w-full object-contain p-1"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="line-clamp-2 text-sm font-semibold text-slate-900">
                              {item.variant.product.title}
                            </p>
                            <p className="mt-0.5 text-xs font-medium text-slate-600">
                              {item.variant.title}
                              {unitWg > 0
                                ? ` • ${formatWeight(unitWg * item.quantity)}`
                                : ""}
                            </p>
                            <div className="mt-2.5 flex flex-wrap items-center gap-3">
                              <div className="inline-flex items-center overflow-hidden rounded-xl border border-slate-300 bg-white shadow-2xs">
                                <button
                                  type="button"
                                  onClick={() =>
                                    void updateCartItem(item.id, {
                                      quantity: Math.max(0, item.quantity - 1),
                                    })
                                  }
                                  aria-label="Decrease quantity"
                                  className="flex h-8 w-8 items-center justify-center border-r border-slate-300 bg-slate-100 text-slate-900 transition-colors hover:bg-[#FEF2F2] hover:text-[#F05C4F] active:bg-red-100"
                                >
                                  <Minus className="h-4 w-4 stroke-[2.5]" />
                                </button>
                                <span className="min-w-[2.25rem] px-2 text-center text-sm font-extrabold tabular-nums text-slate-900">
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
                                  className="flex h-8 w-8 items-center justify-center border-l border-slate-300 bg-slate-100 text-slate-900 transition-colors hover:bg-[#E6F4F1] hover:text-[#0F766E] active:bg-emerald-100"
                                >
                                  <Plus className="h-4 w-4 stroke-[2.5]" />
                                </button>
                              </div>
                              <span className="text-sm font-bold text-slate-900">
                                {formatBdt(sale * item.quantity)}
                              </span>
                              {reg > sale && (
                                <span className="text-xs text-slate-500 line-through">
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
                          className="rounded-lg p-1 text-slate-500 transition-colors hover:bg-red-50 hover:text-red-600"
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
                    <div className="flex items-center justify-between rounded-xl border border-[#128C7E]/30 bg-[#E6F4F1]/60 px-3 py-2 text-sm">
                      <span className="inline-flex items-center gap-1.5 font-bold text-[#0F766E]">
                        <Tag className="h-3.5 w-3.5" />
                        <span>Coupon: {appliedCoupon}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setAppliedCoupon(null);
                          setCouponInput("");
                        }}
                        aria-label="Remove coupon"
                        className="text-slate-600 hover:text-red-600"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => setCouponOpen((o) => !o)}
                        className="flex items-center gap-1.5 text-sm font-semibold text-[#128C7E] hover:underline"
                      >
                        <Tag className="h-3.5 w-3.5" />
                        <span>{t("checkout.havePromo")}</span>
                      </button>

                      {couponOpen && (
                        <div className="mt-2.5 flex gap-2">
                          <input
                            type="text"
                            placeholder={t("checkout.enterPromo")}
                            value={couponInput}
                            onChange={(e) => setCouponInput(e.target.value)}
                            className="h-11 flex-1 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-medium uppercase text-slate-900 placeholder:text-slate-500 focus:border-[#128C7E] focus:outline-none focus:ring-3 focus:ring-[#128C7E]/15"
                          />
                          <button
                            type="button"
                            onClick={handleApplyCoupon}
                            className="h-11 rounded-xl bg-[#128C7E] px-4 text-sm font-bold text-white transition-colors hover:bg-[#0e7367]"
                          >
                            {t("common.apply")}
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>

                {/* Totals */}
                <div className="mt-4 space-y-2.5 border-t border-slate-100 pt-4 text-sm">
                  <div className="flex justify-between text-slate-700">
                    <span>{t("cart.subtotal")}</span>
                    <span className="font-semibold text-slate-900">
                      {formatBdt(quoteTotals.subtotal)}
                    </span>
                  </div>
                  {quoteTotals.productDiscount > 0 && (
                    <div className="flex justify-between text-slate-700">
                      <span>{t("cart.productDiscount")}</span>
                      <span className="font-semibold text-[#0F766E]">
                        − {formatBdt(quoteTotals.productDiscount)}
                      </span>
                    </div>
                  )}
                  {quoteTotals.couponDiscount > 0 && (
                    <div className="flex justify-between text-[#0F766E]">
                      <span>{locale === "bn" ? "কুপন" : "Coupon"} ({appliedCoupon})</span>
                      <span className="font-semibold">
                        − {formatBdt(quoteTotals.couponDiscount)}
                      </span>
                    </div>
                  )}
                  {quoteTotals.totalWeightGrams > 0 && (
                    <div className="flex justify-between text-slate-700">
                      <span>{t("cart.parcelWeight")}</span>
                      <span className="font-semibold text-slate-900">
                        {formatWeight(quoteTotals.totalWeightGrams)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between text-slate-700">
                    <span className="flex flex-col">
                      <span>{t("checkout.deliveryCharge")}</span>
                      {activeZone && (
                        <span className="text-xs font-medium text-slate-600">
                          {tLabel(activeZone.name)}
                        </span>
                      )}
                    </span>
                    {!activeZone ? (
                      <span className="text-sm font-semibold text-amber-700">
                        {t("checkout.selectRegion")}
                      </span>
                    ) : quoteTotals.shippingFee === 0 ? (
                      <span className="self-start rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-[#0F766E]">
                        {t("common.free")}
                      </span>
                    ) : (
                      <span className="font-semibold text-slate-900">
                        {formatBdt(quoteTotals.shippingFee)}
                      </span>
                    )}
                  </div>

                  <div className="mt-2 flex items-center justify-between rounded-xl bg-slate-100/80 px-4 py-3.5">
                    <span className="text-base font-bold text-slate-900">
                      {t("checkout.totalPayable")}
                    </span>
                    <span className="text-2xl font-extrabold text-[#F05C4F]">
                      {formatBdt(quoteTotals.totalAmount)}
                    </span>
                  </div>
                </div>

                <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
                  <Link
                    href="/cart"
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-bold text-slate-700 transition-colors hover:bg-slate-50"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    <span>{t("checkout.backToCart")}</span>
                  </Link>

                  <button
                    type="submit"
                    disabled={placingOrder || Boolean(quoteError)}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#F05C4F] px-6 py-3.5 text-base font-bold text-white shadow-sm transition-colors hover:bg-[#df4d40] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {placingOrder ? (
                      t("checkout.placingOrder")
                    ) : (
                      <>
                        <ArrowRightLogo className="h-4 w-4 shrink-0" />
                        {t("checkout.confirmOrder")}
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </aside>
        </form>
      </div>

      <AddressFormModal
        open={addrModalOpen}
        editingAddress={editingAddress}
        defaultRegion={deliveryRegion ?? "INSIDE_DHAKA"}
        defaultCity={shippingCity}
        defaultArea={shippingArea}
        onClose={() => setAddrModalOpen(false)}
        onSaved={(saved) => {
          setInlineFormOpen(false);
          applyAddressToForm(saved, zones);
          initialAddressAppliedRef.current = true;
        }}
      />

      {/* Mobile OTP Confirmation Modal (renders OUTSIDE <form> — zero hydration issues) */}
      {otpModalOpen && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Verify Mobile Number"
        >
          <div className="relative w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
            <button
              type="button"
              onClick={() => setOtpModalOpen(false)}
              aria-label="Close OTP verification"
              className="absolute right-4 top-4 rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-5 w-5" />
            </button>

            <PhoneOtpAuthCard
              variant="modal"
              initialPhone={customerPhone}
              autoSendOnMount
              onVerified={(verifiedCustomer) => {
                setOtpModalOpen(false);
                if (verifiedCustomer) {
                  void submitVerifiedOrder(verifiedCustomer);
                }
              }}
            />
          </div>
        </div>
      )}

      {/* Sticky Mobile Checkout Action Bar */}
      <div className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur-md shadow-[0_-8px_24px_rgba(15,23,42,0.08)] lg:hidden">
        <div className="mx-auto flex max-w-xl items-center justify-between gap-3">
          <div>
            <span className="block text-[11px] font-semibold text-slate-500">
              Total Payable ({totalCount} {totalCount === 1 ? "item" : "items"})
            </span>
            <span className="text-lg font-black text-[#F05C4F]">
              {formatBdt(quoteTotals.totalAmount)}
            </span>
          </div>
          <button
            type="submit"
            form="checkout-form"
            disabled={placingOrder || Boolean(quoteError)}
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#F05C4F] to-[#ff6a5b] px-6 py-3 text-sm font-bold text-white shadow-lg shadow-[#F05C4F]/25 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {placingOrder ? (
              "Placing Order..."
            ) : (
              <>
                <ArrowRightLogo className="h-4 w-4 shrink-0" />
                <span>Confirm Order</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
