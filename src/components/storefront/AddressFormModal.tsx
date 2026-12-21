"use client";

import React, { useEffect, useState } from "react";
import { Building2, Home, MapPin, Phone, Tag, User, X } from "lucide-react";
import {
  ADDRESS_LABELS,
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

interface AddressFormModalProps {
  open: boolean;
  editingAddress?: SavedAddressDto | null;
  defaultRegion?: DeliveryRegionCode;
  defaultCity?: string;
  defaultArea?: string;
  onClose: () => void;
  onSaved: (address: SavedAddressDto) => void;
}

const PRESET_SET = new Set<string>(["Home", "Office", "Hometown"]);

export function AddressFormModal({
  open,
  editingAddress,
  defaultRegion = "INSIDE_DHAKA",
  defaultCity = "Dhaka",
  defaultArea = "",
  onClose,
  onSaved,
}: AddressFormModalProps) {
  const { t, tLabel } = useLocale();
  const {
    customer,
    savedAddresses,
    refreshAddresses,
    saveGuestAddresses,
    setDeliveryLocation,
    notify,
  } = useStorefront();

  const [labelType, setLabelType] = useState<string>("Home");
  const [customLabel, setCustomLabel] = useState("");
  const [region, setRegion] = useState<DeliveryRegionCode>(defaultRegion);
  const [city, setCity] = useState(defaultCity);
  const [area, setArea] = useState(defaultArea);
  const [recipientName, setRecipientName] = useState("");
  const [phone, setPhone] = useState("");
  const [addressLine, setAddressLine] = useState("");
  const [isDefault, setIsDefault] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingAddress) {
      const lbl = editingAddress.label || "Home";
      if (PRESET_SET.has(lbl)) {
        setLabelType(lbl);
        setCustomLabel("");
      } else {
        setLabelType("Other");
        setCustomLabel(lbl === "Other" ? "" : lbl);
      }
      const reg = inferZoneCodeFromCity(editingAddress.city);
      setRegion(reg);
      setCity(editingAddress.city || (reg === "INSIDE_DHAKA" ? "Dhaka" : "Chattogram"));
      setArea(editingAddress.area ?? "");
      setRecipientName(
        editingAddress.recipientName &&
          !/^Customer \d{4}$/.test(editingAddress.recipientName.trim())
          ? editingAddress.recipientName
          : ""
      );
      setPhone(editingAddress.phone || "");
      setAddressLine(editingAddress.addressLine || "");
      setIsDefault(editingAddress.isDefault);
    } else {
      setLabelType("Home");
      setCustomLabel("");
      setRegion(defaultRegion);
      setCity(
        defaultRegion === "INSIDE_DHAKA"
          ? "Dhaka"
          : defaultCity && defaultCity !== "Dhaka"
            ? defaultCity
            : "Chattogram"
      );
      setArea(defaultArea || "");
      setRecipientName("");
      setPhone("");
      setAddressLine("");
      setIsDefault(false);
    }
  }, [open, editingAddress, defaultRegion, defaultCity, defaultArea, customer]);

  if (!open) return null;

  function handleRegionSwitch(next: DeliveryRegionCode) {
    setRegion(next);
    if (next === "INSIDE_DHAKA") {
      setCity("Dhaka");
    } else if (!city || inferZoneCodeFromCity(city) === "INSIDE_DHAKA") {
      setCity("Chattogram");
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const finalLabel =
      labelType === "Other"
        ? customLabel.trim() || "Other"
        : labelType;
    const finalCity =
      region === "INSIDE_DHAKA" ? "Dhaka" : city.trim() || "Chattogram";
    const finalArea = area.trim() || null;

    setSaving(true);
    try {
      if (customer) {
        const res = await fetch("/api/account/addresses", {
          method: editingAddress ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...(editingAddress ? { id: editingAddress.id } : {}),
            label: finalLabel,
            recipientName: recipientName.trim(),
            phone: phone.trim(),
            addressLine: addressLine.trim(),
            city: finalCity,
            area: finalArea,
            isDefault,
          }),
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          notify(json.error?.message || "Failed to save address", "error");
          return;
        }
        const saved: SavedAddressDto = json.data;
        await refreshAddresses();
        setDeliveryLocation({
          region: inferZoneCodeFromCity(saved.city),
          city: saved.city,
          area: saved.area,
          addressId: saved.id,
          label: saved.label,
        });
        notify(editingAddress ? "Address updated" : "Address saved");
        onSaved(saved);
        onClose();
      } else {
        // Guest saved addresses in localStorage
        const nowIso = new Date().toISOString();
        const saved: SavedAddressDto = {
          id: editingAddress?.id ?? `guest_${Date.now()}`,
          label: finalLabel,
          recipientName: recipientName.trim(),
          phone: phone.trim(),
          addressLine: addressLine.trim(),
          city: finalCity,
          area: finalArea,
          isDefault,
          createdAt: editingAddress?.createdAt ?? nowIso,
          updatedAt: nowIso,
        };
        const remaining = savedAddresses
          .filter((a) => a.id !== saved.id)
          .map((a) => (isDefault ? { ...a, isDefault: false } : a));
        const nextList = [saved, ...remaining];
        saveGuestAddresses(nextList);
        setDeliveryLocation({
          region: inferZoneCodeFromCity(saved.city),
          city: saved.city,
          area: saved.area,
          addressId: saved.id,
          label: saved.label,
        });
        notify(editingAddress ? "Address updated" : "Address saved");
        onSaved(saved);
        onClose();
      }
    } catch {
      notify("Network error while saving address", "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[1100] flex items-center justify-center bg-slate-900/60 p-3 backdrop-blur-xs sm:p-4">
      <div className="animate-fade-up max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl sm:p-6">
        <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-lg font-black text-slate-900">
              {editingAddress ? t("address.editTitle") : t("address.addTitle")}
            </h2>
            <p className="text-xs text-slate-500">
              {t("account.savedAddressesSub")}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close address modal"
            className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {/* Address Label Selector */}
          <div>
            <label className="mb-1.5 block font-bold text-slate-700">
              {t("address.label")} *
            </label>
            <div className="grid grid-cols-4 gap-2">
              {ADDRESS_LABELS.map((lbl) => {
                const active = labelType === lbl;
                const Icon =
                  lbl === "Home"
                    ? Home
                    : lbl === "Office"
                      ? Building2
                      : lbl === "Hometown"
                        ? MapPin
                        : Tag;
                return (
                  <button
                    key={lbl}
                    type="button"
                    onClick={() => setLabelType(lbl)}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-bold transition-all ${
                      active
                        ? "border-[#128C7E] bg-[#128C7E]/10 text-[#128C7E]"
                        : "border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 hover:bg-white"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{tLabel(lbl)}</span>
                  </button>
                );
              })}
            </div>
            {labelType === "Other" && (
              <input
                type="text"
                placeholder="Custom label (e.g. Parents House, Hostel)"
                value={customLabel}
                onChange={(e) => setCustomLabel(e.target.value)}
                className="mt-2 h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-xs font-medium focus:border-[#128C7E] focus:bg-white focus:outline-none"
              />
            )}
          </div>

          {/* Delivery Region Toggle */}
          <div>
            <label className="mb-1.5 block font-bold text-slate-700">
              {t("address.region")}
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => handleRegionSwitch("INSIDE_DHAKA")}
                className={`rounded-xl border-2 px-3 py-2.5 text-left transition-all ${
                  region === "INSIDE_DHAKA"
                    ? "border-[#128C7E] bg-[#128C7E]/5 text-[#128C7E]"
                    : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                }`}
              >
                <span className="block text-xs font-extrabold">
                  {t("checkout.insideDhaka")}
                </span>
                <span className="block text-[10px] text-slate-500">
                  {t("checkout.insideDhakaSub")}
                </span>
              </button>
              <button
                type="button"
                onClick={() => handleRegionSwitch("OUTSIDE_DHAKA")}
                className={`rounded-xl border-2 px-3 py-2.5 text-left transition-all ${
                  region === "OUTSIDE_DHAKA"
                    ? "border-[#F05C4F] bg-[#F05C4F]/5 text-[#F05C4F]"
                    : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                }`}
              >
                <span className="block text-xs font-extrabold">
                  {t("checkout.outsideDhaka")}
                </span>
                <span className="block text-[10px] text-slate-500">
                  {t("checkout.outsideDhakaSub")}
                </span>
              </button>
            </div>
          </div>

          {/* City & Area */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-bold text-slate-700">
                City / District *
              </label>
              {region === "INSIDE_DHAKA" ? (
                <input
                  type="text"
                  readOnly
                  value="Dhaka"
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-100 px-3 text-xs font-bold text-slate-700"
                />
              ) : (
                <>
                  <input
                    type="text"
                    required
                    list="outside-dhaka-cities"
                    placeholder="Select or type district/city"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-xs font-medium focus:border-[#F05C4F] focus:bg-white focus:outline-none"
                  />
                  <datalist id="outside-dhaka-cities">
                    {OUTSIDE_DHAKA_CITIES.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </>
              )}
            </div>

            <div>
              <label className="mb-1 block font-bold text-slate-700">
                Area / Thana
              </label>
              <input
                type="text"
                list={region === "INSIDE_DHAKA" ? "dhaka-area-list" : undefined}
                placeholder={
                  region === "INSIDE_DHAKA"
                    ? "e.g. Dhanmondi, Mirpur, Uttara"
                    : "e.g. Sadar, Halishahar, Zindabazar"
                }
                value={area}
                onChange={(e) => setArea(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-xs font-medium focus:border-[#128C7E] focus:bg-white focus:outline-none"
              />
              {region === "INSIDE_DHAKA" && (
                <datalist id="dhaka-area-list">
                  {DHAKA_AREAS.map((a) => (
                    <option key={a} value={a} />
                  ))}
                </datalist>
              )}
            </div>
          </div>

          {/* Recipient Name & Phone */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-bold text-slate-700">
                Recipient Name *
              </label>
              <div className="relative">
                <User className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  required
                  minLength={2}
                  placeholder="Full name"
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-9 pr-3 text-xs font-medium focus:border-[#128C7E] focus:bg-white focus:outline-none"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block font-bold text-slate-700">
                Phone Number *
              </label>
              <div className="relative">
                <Phone className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                <input
                  type="tel"
                  required
                  minLength={10}
                  placeholder="01XXXXXXXXX"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-9 pr-3 text-xs font-medium focus:border-[#128C7E] focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Full Street Address */}
          <div>
            <label className="mb-1 block font-bold text-slate-700">
              House / Road / Flat / Landmark *
            </label>
            <textarea
              required
              minLength={5}
              rows={2}
              placeholder="House no, Road no, Floor, Nearby landmark..."
              value={addressLine}
              onChange={(e) => setAddressLine(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs font-medium focus:border-[#128C7E] focus:bg-white focus:outline-none"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 font-semibold text-slate-700">
            <input
              type="checkbox"
              checked={isDefault}
              onChange={(e) => setIsDefault(e.target.checked)}
              className="accent-[#128C7E]"
            />
            <span>Save as preferred address</span>
          </label>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2.5 font-bold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-[#128C7E] px-5 py-2.5 font-bold text-white shadow-sm hover:bg-[#0e7367] disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save & Use Address"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
