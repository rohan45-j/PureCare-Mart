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
import { formatBdt } from "@/lib/utils/format";
import { AddressFormModal } from "@/components/storefront/AddressFormModal";
import {
  ArrowRightLogo,
  BkashBrandLogo,
  CodBrandLogo,
  SslcommerzBrandLogo,
} from "@/components/storefront/PaymentLogos";
import { SafeImage } from "@/components/storefront/SafeImage";
import {
  useStorefront,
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
  "rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_12px_32px_-16px_rgba(15,23,42,0.18)] sm:p-6";
const INPUT_CLASS =
  "h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-4 text-sm font-medium text-slate-900 placeholder:text-slate-400 transition-all focus:border-[#F05C4F] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#F05C4F]/10";
const INPUT_ICON_CLASS =
  "h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-11 pr-4 text-sm font-medium text-slate-900 placeholder:text-slate-400 transition-all focus:border-[#F05C4F] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#F05C4F]/10";
const LABEL_CLASS = "mb-1.5 block text-[13px] font-semibold text-slate-700";

function AddressLabelIcon({ label }: { label: string }) {
  if (label === "Home") return <Home className="h-3.5 w-3.5" />;
  if (label === "Office") return <Building2 className="h-3.5 w-3.5" />;
  if (label === "Hometown") return <MapPin className="h-3.5 w-3.5" />;
  return <Tag className="h-3.5 w-3.5" />;
}

export default function CheckoutPage() {
  const router = useRouter();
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
  const [shippingCity, setShippingCity] = useState("Dhaka");
  const [shippingArea, setShippingArea] = useState("");
  const [shippingAddress, setShippingAddress] = useState("");
  const [customerNote, setCustomerNote] = useState("");
  const [saveAddressOnOrder, setSaveAddressOnOrder] = useState(true);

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

  const initialAddressAppliedRef = useRef(false);

  const applyZoneForCity = useCallback(
    (cityValue: string, zoneList: ShippingZoneDto[]) => {
      if (!zoneList.length) return;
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
      setCustomerName(addr.recipientName);
      setCustomerPhone(addr.phone);
      setShippingAddress(addr.addressLine);
      setShippingCity(addr.city || "Dhaka");
      setShippingArea(addr.area ?? "");
      applyZoneForCity(addr.city || "Dhaka", zoneList);
    },
    [applyZoneForCity]
  );

  useEffect(() => {
    if (customer) {
      setCustomerName((prev) => prev || customer.name);
      setCustomerPhone((prev) => prev || customer.phone);
      setCustomerEmail((prev) => prev || customer.email || "");
    }
  }, [customer]);

  // Load shipping zones and payment mode
  useEffect(() => {
    fetch("/api/storefront/bootstrap", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json?.success && Array.isArray(json.data?.shippingZones)) {
          const zList: ShippingZoneDto[] = json.data.shippingZones;
          setZones(zList);
          const def = resolveZoneForAddress(
            zList,
            deliveryLocation?.city,
            deliveryLocation?.region
          );
          if (def) {
            setSelectedZoneId(def.id);
            if (def.methods[0]) setSelectedMethodId(def.methods[0].id);
          }
        }
      })
      .catch(() => {});
  }, [deliveryLocation?.city, deliveryLocation?.region]);

  // Auto-select the latest / default saved address once addresses & zones load
  useEffect(() => {
    if (!addressesLoaded || zones.length === 0) return;

    if (savedAddresses.length > 0) {
      // If we haven't initialized yet, or the previously selected address was removed
      const stillExists =
        selectedAddressId &&
        savedAddresses.some((a) => a.id === selectedAddressId);

      if (!initialAddressAppliedRef.current || !stillExists) {
        const preferred =
          (deliveryLocation?.addressId
            ? savedAddresses.find((a) => a.id === deliveryLocation.addressId)
            : null) ?? savedAddresses[0];
        if (preferred) {
          applyAddressToForm(preferred, zones);
          initialAddressAppliedRef.current = true;
        }
      }
    } else if (!initialAddressAppliedRef.current) {
      // Prefill city/area from header location picker if user set location first
      if (deliveryLocation?.city) {
        setShippingCity(deliveryLocation.city);
        setShippingArea(deliveryLocation.area ?? "");
        applyZoneForCity(deliveryLocation.city, zones);
      }
      initialAddressAppliedRef.current = true;
    }
  }, [
    addressesLoaded,
    savedAddresses,
    zones,
    selectedAddressId,
    deliveryLocation,
    applyAddressToForm,
    applyZoneForCity,
  ]);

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
  const activeMethod =
    activeZone?.methods.find((m) => m.id === selectedMethodId) ??
    activeZone?.methods[0];
  const deliveryRegion: DeliveryRegionCode = inferZoneCodeFromCity(shippingCity);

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
    }
  }, [
    selectedZoneId,
    selectedMethodId,
    appliedCoupon,
    selectedItemsPayload,
    fetchQuote,
  ]);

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

  async function handleDeleteSavedAddress(id: string) {
    if (customer) {
      const res = await fetch("/api/account/addresses", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      if (res.ok) {
        const nextList = await refreshAddresses();
        if (selectedAddressId === id) {
          if (nextList[0]) {
            applyAddressToForm(nextList[0], zones);
          } else {
            setSelectedAddressId(null);
          }
        }
        notify("Address removed");
      }
    } else {
      const nextList = savedAddresses.filter((a) => a.id !== id);
      saveGuestAddresses(nextList);
      if (selectedAddressId === id) {
        if (nextList[0]) {
          applyAddressToForm(nextList[0], zones);
        } else {
          setSelectedAddressId(null);
        }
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
          isDefault: true,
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
    } else {
      const nowIso = new Date().toISOString();
      const nextAddr: SavedAddressDto = {
        id: selected?.id ?? `guest_${Date.now()}`,
        label: addressLabel || "Home",
        recipientName: trimmedName,
        phone: trimmedPhone,
        addressLine: trimmedAddr,
        city: trimmedCity,
        area: trimmedArea,
        isDefault: true,
        createdAt: selected?.createdAt ?? nowIso,
        updatedAt: nowIso,
      };
      const remaining = savedAddresses
        .filter((a) => a.id !== nextAddr.id)
        .map((a) => ({ ...a, isDefault: false }));
      saveGuestAddresses([nextAddr, ...remaining]);
      setDeliveryLocation({
        region: inferZoneCodeFromCity(nextAddr.city),
        city: nextAddr.city,
        area: nextAddr.area,
        addressId: nextAddr.id,
        label: nextAddr.label,
      });
    }
  }

  async function handlePlaceOrder(e: React.FormEvent) {
    e.preventDefault();
    if (selectedItems.length === 0 || !selectedZoneId || quoteError) return;

    setPlacingOrder(true);
    try {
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
  const showInlineForm = savedAddresses.length === 0 || inlineFormOpen;

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-white pb-24 lg:pb-10">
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
                Confirm your delivery address and complete your order
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-100 bg-emerald-50 px-3.5 py-1.5 text-xs font-semibold text-emerald-700">
              <ShieldCheck className="h-4 w-4" />
              SSL Secured Checkout
            </div>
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
              1
            </span>
            <span className="hidden sm:inline">Address &amp; Details</span>
          </li>
          <li className="h-px flex-1 bg-slate-200" />
          <li className="flex items-center gap-1.5 text-slate-400">
            <span className="grid h-6 w-6 place-items-center rounded-full border border-slate-200 bg-white text-slate-400">
              2
            </span>
            <span className="hidden sm:inline">Payment</span>
          </li>
        </ol>

        <form
          id="checkout-form"
          onSubmit={handlePlaceOrder}
          className="grid grid-cols-1 gap-6 lg:grid-cols-[1.35fr_0.85fr] lg:items-start xl:gap-8"
        >
          {/* Left Column */}
          <div className="space-y-6">
            {/* Step 1: Delivery Address (Unified Modern Selector + Form) */}
            <div className={CARD_CLASS}>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-[#F05C4F] to-[#ff8a7a] text-sm font-bold text-white shadow-sm">
                    1
                  </span>
                  <div>
                    <h2 className="text-base font-bold text-slate-900 sm:text-lg">
                      Delivery Address
                    </h2>
                    <p className="text-xs text-slate-500">
                      {savedAddresses.length > 0
                        ? "Latest saved address is selected — delivery charge updates automatically"
                        : "Enter your delivery details — delivery charge updates automatically"}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEditingAddress(null);
                    setAddrModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#128C7E] px-3.5 py-2 text-xs font-bold text-white shadow-xs transition-all hover:bg-[#0e7367]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add New Address</span>
                </button>
              </div>

              {savedAddresses.length > 0 && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {savedAddresses.map((addr, idx) => {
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
                            {(addr.isDefault || idx === 0) && (
                              <span className="rounded-full bg-slate-900 px-2 py-0.5 text-[9px] font-bold text-white">
                                {addr.isDefault ? "Default" : "Latest"}
                              </span>
                            )}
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
                <div className={savedAddresses.length > 0 ? "mt-5 border-t border-slate-100 pt-5" : "mt-2"}>
                  {savedAddresses.length > 0 && (
                    <div className="mb-3 flex items-center justify-between">
                      <p className="text-xs font-bold text-slate-700">
                        Enter New / Custom Delivery Address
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

              {/* Address Label Chips */}
              <div className="mb-4">
                <label className={LABEL_CLASS}>Address Type</label>
                <div className="flex flex-wrap gap-2">
                  {ADDRESS_LABELS.map((lbl) => {
                    const active = addressLabel === lbl;
                    return (
                      <button
                        key={lbl}
                        type="button"
                        onClick={() => setAddressLabel(lbl)}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition-all ${
                          active
                            ? "border-[#128C7E] bg-[#128C7E]/10 text-[#128C7E]"
                            : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-white"
                        }`}
                      >
                        <AddressLabelIcon label={lbl} />
                        <span>{lbl}</span>
                      </button>
                    );
                  })}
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

                {/* Region Quick Switch + City & Area */}
                <div className="sm:col-span-2">
                  <label className={LABEL_CLASS}>Delivery Region *</label>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setShippingCity("Dhaka");
                        applyZoneForCity("Dhaka", zones);
                      }}
                      className={`rounded-xl border-2 px-3.5 py-2.5 text-left text-xs font-bold transition-all ${
                        deliveryRegion === "INSIDE_DHAKA"
                          ? "border-[#128C7E] bg-[#128C7E]/5 text-[#128C7E]"
                          : "border-slate-200 bg-slate-50/70 text-slate-600 hover:bg-white"
                      }`}
                    >
                      Inside Dhaka City
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const nextCity =
                          inferZoneCodeFromCity(shippingCity) === "INSIDE_DHAKA"
                            ? "Chattogram"
                            : shippingCity;
                        setShippingCity(nextCity);
                        applyZoneForCity(nextCity, zones);
                      }}
                      className={`rounded-xl border-2 px-3.5 py-2.5 text-left text-xs font-bold transition-all ${
                        deliveryRegion === "OUTSIDE_DHAKA"
                          ? "border-[#F05C4F] bg-[#F05C4F]/5 text-[#F05C4F]"
                          : "border-slate-200 bg-slate-50/70 text-slate-600 hover:bg-white"
                      }`}
                    >
                      Outside Dhaka
                    </button>
                  </div>
                </div>

                <div>
                  <label className={LABEL_CLASS}>City / District *</label>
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
                        placeholder="Select or type city/district"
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
                  <label className={LABEL_CLASS}>Area / Thana</label>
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
                  <label className={LABEL_CLASS}>
                    Email{" "}
                    <span className="font-normal text-slate-400">
                      (Optional — for order &amp; status notifications)
                    </span>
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
                    Order Notes{" "}
                    <span className="font-normal text-slate-400">(Optional)</span>
                  </label>
                  <input
                    type="text"
                    placeholder="Delivery instructions..."
                    value={customerNote}
                    onChange={(e) => setCustomerNote(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-100 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={saveAddressOnOrder}
                      onChange={(e) => setSaveAddressOnOrder(e.target.checked)}
                      className="accent-[#128C7E]"
                    />
                    <span>
                      {selectedAddressId
                        ? "Save any address updates as my default address"
                        : "Save this delivery address as my default for future orders"}
                    </span>
                  </label>
                </div>
              </div>
            </div>
              )}

              {activeZone && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#128C7E]/25 bg-[#E6F4F1]/60 px-4 py-3 text-xs">
                  <div className="flex items-center gap-2.5">
                    <Truck className="h-4 w-4 shrink-0 text-[#128C7E]" />
                    <div>
                      <span className="font-bold text-slate-900">
                        {activeZone.name}
                      </span>
                      <span className="ml-1.5 text-slate-600">
                        • {activeMethod?.estimatedDays || "Standard delivery"}
                      </span>
                      {activeMethod && (
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          Rate: Base {formatBdt(activeMethod.fee)} (up to{" "}
                          {formatWeight(activeMethod.baseWeightGrams ?? 1000)})
                          {Number(activeMethod.extraWeightFee ?? 0) > 0
                            ? ` • +${formatBdt(activeMethod.extraWeightFee ?? 0)} per ${formatWeight(activeMethod.weightStepGrams ?? 1000)}`
                            : ""}
                          {quoteTotals.weightSurcharge > 0
                            ? ` — +${formatBdt(quoteTotals.weightSurcharge)} weight fee applied`
                            : ""}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    {quoteTotals.totalWeightGrams > 0 && (
                      <span className="inline-flex items-center gap-1 font-semibold text-slate-600">
                        <Scale className="h-3.5 w-3.5 text-[#128C7E]" />
                        {formatWeight(quoteTotals.totalWeightGrams)}
                      </span>
                    )}
                    <span className="font-extrabold text-[#128C7E]">
                      {quoteTotals.shippingFee === 0
                        ? "FREE Delivery"
                        : `Delivery: ${formatBdt(quoteTotals.shippingFee)}`}
                    </span>
                  </div>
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
              <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-slate-800 to-slate-600 text-sm font-bold text-white shadow-sm">
                    2
                  </span>
                  <div>
                    <h2 className="text-base font-bold text-slate-900 sm:text-lg">
                      Payment Method
                    </h2>
                    <p className="text-xs text-slate-500">
                      Choose how you&apos;d like to pay for your order
                    </p>
                  </div>
                </div>
                <span className="hidden items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-semibold text-slate-600 sm:inline-flex">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#0F766E]" />
                  Encrypted &amp; Safe
                </span>
              </div>

              <div
                role="radiogroup"
                aria-label="Payment Method"
                className="flex flex-col divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 md:grid md:grid-cols-3 md:gap-3.5 md:divide-y-0 md:overflow-visible md:rounded-none md:border-0"
              >
                {[
                  {
                    id: "COD" as const,
                    label: "Cash on Delivery (COD)",
                    sub: "Pay with cash when order delivered",
                    brandLogo: <CodBrandLogo />,
                  },
                  {
                    id: "BKASH" as const,
                    label: "bKash",
                    sub: "Pay with bKash",
                    brandLogo: <BkashBrandLogo />,
                  },
                  {
                    id: "SSLCOMMERZ" as const,
                    label: "SSL Payment Gateway",
                    sub: "Pay with VISA, Mastercard, MFS and Others",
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
                      className={`grid w-full cursor-pointer grid-cols-[auto_1fr_auto] items-center gap-x-3.5 px-4 py-4 text-left transition-all md:grid-cols-[auto_1fr] md:content-between md:items-center md:gap-x-2 md:gap-y-4 md:rounded-2xl md:border-2 md:p-4 md:hover:-translate-y-0.5 ${
                        active
                          ? "bg-slate-50/70 md:border-[#0F766E] md:bg-[#E6F4F1]/45 md:shadow-sm md:ring-2 md:ring-[#0F766E]/10"
                          : "bg-white hover:bg-slate-50/60 md:border-slate-200 md:hover:border-slate-300 md:hover:shadow-xs"
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`col-start-1 row-start-1 grid h-6 w-6 shrink-0 place-items-center rounded-full transition-all md:h-5 md:w-5 ${
                          active
                            ? "bg-[#0F766E]"
                            : "border-2 border-slate-300 bg-white"
                        }`}
                      >
                        {active && (
                          <span className="h-2.5 w-2.5 rounded-full bg-white md:h-2 md:w-2" />
                        )}
                      </span>

                      <div className="col-start-2 row-start-1 min-w-0 md:col-span-2 md:col-start-1 md:row-start-2">
                        <span className="block text-[15px] font-semibold text-slate-900 md:text-sm md:font-bold">
                          {pm.label}
                        </span>
                        <span className="mt-0.5 block text-xs leading-snug text-slate-500">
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

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#128C7E]/20 bg-[#E6F4F1]/55 px-4 py-3 text-xs text-slate-700">
                <p className="font-medium leading-relaxed">
                  {paymentMethod === "COD" &&
                    "Pay in cash at your doorstep when the courier delivers your parcel. No advance payment needed."}
                  {paymentMethod === "BKASH" &&
                    "You will be redirected to secure bKash checkout to confirm your payment with PIN & OTP."}
                  {paymentMethod === "SSLCOMMERZ" &&
                    "Supports VISA, Mastercard, Amex, Nagad, Rocket, Upay & Internet Banking via 256-bit SSL."}
                </p>
                <span className="shrink-0 font-extrabold text-[#0F766E]">
                  Payable: {formatBdt(quoteTotals.totalAmount)}
                </span>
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
                    const unitWg =
                      item.variant.weightGrams ??
                      item.variant.product.weightGrams ??
                      0;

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
                              {unitWg > 0
                                ? ` • ${formatWeight(unitWg * item.quantity)}`
                                : ""}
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
                  {quoteTotals.totalWeightGrams > 0 && (
                    <div className="flex justify-between text-slate-600">
                      <span>Total Parcel Weight</span>
                      <span className="font-semibold text-slate-900">
                        {formatWeight(quoteTotals.totalWeightGrams)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between text-slate-600">
                    <span className="flex flex-col">
                      <span>Delivery Charge</span>
                      {activeZone && (
                        <span className="text-[11px] font-medium text-slate-400">
                          {activeZone.name}
                          {quoteTotals.weightSurcharge > 0
                            ? ` (Base ${formatBdt(quoteTotals.baseShippingFee)} + Weight ${formatBdt(quoteTotals.weightSurcharge)})`
                            : ""}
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
                    disabled={placingOrder || Boolean(quoteError)}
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

      <AddressFormModal
        open={addrModalOpen}
        editingAddress={editingAddress}
        defaultRegion={deliveryRegion}
        defaultCity={shippingCity}
        defaultArea={shippingArea}
        onClose={() => setAddrModalOpen(false)}
        onSaved={(saved) => {
          setInlineFormOpen(false);
          applyAddressToForm(saved, zones);
          initialAddressAppliedRef.current = true;
        }}
      />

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
