"use client";

import React, { useEffect, useState } from "react";
import {
  Building2,
  CheckCircle2,
  Home,
  MapPin,
  Plus,
  Tag,
  X,
} from "lucide-react";
import {
  DHAKA_AREAS,
  OUTSIDE_DHAKA_CITIES,
  inferZoneCodeFromCity,
  type DeliveryRegionCode,
} from "@/lib/shipping/weight-and-location";
import {
  useStorefront,
  type SavedAddressDto,
} from "@/components/storefront/StorefrontProviders";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { AddressFormModal } from "./AddressFormModal";

export function LocationPickerModal() {
  const { t, tLabel } = useLocale();
  const {
    locationModalOpen,
    setLocationModalOpen,
    deliveryLocation,
    setDeliveryLocation,
    savedAddresses,
    notify,
  } = useStorefront();

  const [region, setRegion] = useState<DeliveryRegionCode>(
    deliveryLocation?.region ?? "INSIDE_DHAKA"
  );
  const [city, setCity] = useState(deliveryLocation?.city ?? "Dhaka");
  const [area, setArea] = useState(deliveryLocation?.area ?? "");
  const [addAddressOpen, setAddAddressOpen] = useState(false);

  useEffect(() => {
    if (!locationModalOpen) return;
    setRegion(deliveryLocation?.region ?? "INSIDE_DHAKA");
    setCity(deliveryLocation?.city ?? "Dhaka");
    setArea(deliveryLocation?.area ?? "");
  }, [locationModalOpen, deliveryLocation]);

  if (!locationModalOpen) return null;

  function selectSavedAddress(addr: SavedAddressDto) {
    setDeliveryLocation({
      region: inferZoneCodeFromCity(addr.city),
      city: addr.city,
      area: addr.area,
      addressId: addr.id,
      label: addr.label,
    });
    notify(`Delivery location set to ${addr.label} (${addr.city})`);
    setLocationModalOpen(false);
  }

  function confirmQuickLocation(e: React.FormEvent) {
    e.preventDefault();
    const finalCity =
      region === "INSIDE_DHAKA" ? "Dhaka" : city.trim() || "Chattogram";
    setDeliveryLocation({
      region,
      city: finalCity,
      area: area.trim() || null,
      addressId: null,
      label: null,
    });
    notify(
      `Location set to ${area.trim() ? `${area.trim()}, ` : ""}${finalCity}`
    );
    setLocationModalOpen(false);
  }

  return (
    <>
      <div className="fixed inset-0 z-[1050] flex items-center justify-center bg-slate-900/60 p-3 backdrop-blur-xs sm:p-4">
        <div className="animate-fade-up max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl sm:p-6">
          <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2.5">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#E6F4F1] text-[#128C7E]">
                <MapPin className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-base font-black text-slate-900">
                  {t("location.title")}
                </h2>
                <p className="text-xs text-slate-500">
                  {t("location.subtitle")}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLocationModalOpen(false)}
              aria-label="Close location modal"
              className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Saved Addresses Section */}
          <div className="mb-5">
            <div className="mb-2.5 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                {t("location.savedAddresses")} ({savedAddresses.length})
              </span>
              <button
                type="button"
                onClick={() => setAddAddressOpen(true)}
                className="inline-flex items-center gap-1 rounded-lg bg-[#128C7E]/10 px-2.5 py-1 text-xs font-bold text-[#128C7E] hover:bg-[#128C7E]/20"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{t("location.addAddress")}</span>
              </button>
            </div>

            {savedAddresses.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-4 text-center text-xs text-slate-500">
                {t("location.noSaved")}
              </div>
            ) : (
              <div className="space-y-2">
                {savedAddresses.map((addr) => {
                  const active = deliveryLocation?.addressId === addr.id;
                  const Icon =
                    addr.label === "Home"
                      ? Home
                      : addr.label === "Office"
                        ? Building2
                        : addr.label === "Hometown"
                          ? MapPin
                          : Tag;
                  return (
                    <button
                      key={addr.id}
                      type="button"
                      onClick={() => selectSavedAddress(addr)}
                      className={`flex w-full items-start justify-between gap-2.5 rounded-2xl border p-3 text-left transition-all ${
                        active
                          ? "border-[#128C7E] bg-[#128C7E]/5 ring-1 ring-[#128C7E]/30"
                          : "border-slate-200 bg-white hover:border-[#128C7E]/50"
                      }`}
                    >
                      <div className="flex min-w-0 items-start gap-2.5">
                        <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-slate-100 text-[#128C7E]">
                          <Icon className="h-3.5 w-3.5" />
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-extrabold text-slate-900">
                              {tLabel(addr.label)}
                            </span>
                            <span className="text-[11px] font-semibold text-slate-500">
                              • {addr.area ? `${addr.area}, ` : ""}
                              {addr.city}
                            </span>
                            {addr.isDefault && (
                              <span className="rounded-full bg-[#E6F4F1] px-2 py-0.5 text-[9px] font-bold text-[#128C7E]">
                                Default
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 truncate text-[11px] text-slate-500">
                            {addr.addressLine}
                          </p>
                        </div>
                      </div>
                      {active && (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-[#128C7E]" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Quick Region / Area Selector */}
          <form
            onSubmit={confirmQuickLocation}
            className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 text-xs"
          >
            <p className="font-bold text-slate-800">
              {t("location.quickSelect")}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setRegion("INSIDE_DHAKA");
                  setCity("Dhaka");
                }}
                className={`rounded-xl border-2 px-3 py-2 text-left font-bold transition-all ${
                  region === "INSIDE_DHAKA"
                    ? "border-[#128C7E] bg-white text-[#128C7E]"
                    : "border-slate-200 bg-white/70 text-slate-600"
                }`}
              >
                {t("location.insideDhaka")}
              </button>
              <button
                type="button"
                onClick={() => {
                  setRegion("OUTSIDE_DHAKA");
                  if (!city || inferZoneCodeFromCity(city) === "INSIDE_DHAKA") {
                    setCity("Chattogram");
                  }
                }}
                className={`rounded-xl border-2 px-3 py-2 text-left font-bold transition-all ${
                  region === "OUTSIDE_DHAKA"
                    ? "border-[#F05C4F] bg-white text-[#F05C4F]"
                    : "border-slate-200 bg-white/70 text-slate-600"
                }`}
              >
                {t("location.outsideDhaka")}
              </button>
            </div>

            {region === "INSIDE_DHAKA" ? (
              <div>
                <label className="mb-1 block font-semibold text-slate-600">
                  Dhaka Area (Optional)
                </label>
                <input
                  type="text"
                  list="header-dhaka-areas"
                  placeholder="e.g. Dhanmondi, Mirpur, Uttara"
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs focus:border-[#128C7E] focus:outline-none"
                />
                <datalist id="header-dhaka-areas">
                  {DHAKA_AREAS.map((a) => (
                    <option key={a} value={a} />
                  ))}
                </datalist>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">
                    District / City *
                  </label>
                  <input
                    type="text"
                    required
                    list="header-outside-cities"
                    placeholder="Select or type city"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs focus:border-[#F05C4F] focus:outline-none"
                  />
                  <datalist id="header-outside-cities">
                    {OUTSIDE_DHAKA_CITIES.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">
                    Area / Thana (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Sadar"
                    value={area}
                    onChange={(e) => setArea(e.target.value)}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs focus:border-[#F05C4F] focus:outline-none"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              className="w-full rounded-xl bg-[#F05C4F] py-2.5 text-xs font-bold text-white hover:bg-[#df4d40]"
            >
              {t("location.confirm")}
            </button>
          </form>
        </div>
      </div>

      <AddressFormModal
        open={addAddressOpen}
        defaultRegion={region}
        defaultCity={city}
        defaultArea={area}
        onClose={() => setAddAddressOpen(false)}
        onSaved={() => {
          setAddAddressOpen(false);
          setLocationModalOpen(false);
        }}
      />
    </>
  );
}
