"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Heart,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  MapPin,
  Package,
  Phone,
  Plus,
  ShieldCheck,
  Trash2,
  User,
} from "lucide-react";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { useStorefront } from "@/components/storefront/StorefrontProviders";

interface AddressDto {
  id: string;
  label: string;
  recipientName: string;
  phone: string;
  addressLine: string;
  city: string;
  isDefault: boolean;
}

export default function CustomerAccountPage() {
  const router = useRouter();
  const { refreshAuth, notify } = useStorefront();

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [addresses, setAddresses] = useState<AddressDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  const [addrFormOpen, setAddrFormOpen] = useState(false);
  const [addrLabel, setAddrLabel] = useState("Home");
  const [addrLine, setAddrLine] = useState("");
  const [addrCity, setAddrCity] = useState("Dhaka");
  const [savingAddress, setSavingAddress] = useState(false);

  async function loadProfile() {
    setLoading(true);
    try {
      const res = await fetch("/api/account/profile", { cache: "no-store" });
      if (res.status === 401) {
        router.push("/login?navigateFrom=/account");
        return;
      }
      const json = await res.json();
      if (json.success && json.data) {
        setName(json.data.name ?? "");
        setPhone(json.data.phone ?? "");
        setEmail(json.data.email ?? "");
        setAddresses(json.data.addresses ?? []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadProfile();
  }, []);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await fetch("/api/account/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        await refreshAuth();
        notify("Profile updated successfully");
      } else {
        notify(json.error?.message || "Update failed", "error");
      }
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword.length < 8) {
      notify("New password must be at least 8 characters", "error");
      return;
    }
    if (newPassword !== confirmPassword) {
      notify("New password and confirmation do not match", "error");
      return;
    }
    setSavingPassword(true);
    try {
      const res = await fetch("/api/account/password", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
        notify("Password updated successfully");
      } else {
        notify(json.error?.message || "Failed to update password", "error");
      }
    } finally {
      setSavingPassword(false);
    }
  }

  async function handleAddAddress(e: React.FormEvent) {
    e.preventDefault();
    setSavingAddress(true);
    try {
      const res = await fetch("/api/account/addresses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label: addrLabel,
          recipientName: name,
          phone,
          addressLine: addrLine,
          city: addrCity,
          isDefault: addresses.length === 0,
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setAddrLine("");
        setAddrFormOpen(false);
        await loadProfile();
        notify("Address saved");
      } else {
        notify(json.error?.message || "Failed to save address", "error");
      }
    } finally {
      setSavingAddress(false);
    }
  }

  async function handleDeleteAddress(id: string) {
    await fetch("/api/account/addresses", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    await loadProfile();
    notify("Address removed");
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    await refreshAuth();
    router.push("/");
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-[1340px] px-4 py-12 text-center text-sm text-slate-500">
        Loading account...
      </div>
    );
  }

  const initials = (name || "U")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <div className="mx-auto max-w-[1340px] px-3 py-6 sm:px-6 md:py-8 lg:px-8">
      {/* Modern Account Hero Banner */}
      <div className="animate-fade-up mb-6 flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/90 bg-gradient-to-r from-[#E6F4F1]/65 via-white to-[#FEF2F2]/65 p-5 shadow-xs sm:flex-row sm:items-center sm:p-6">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#F05C4F] to-[#128C7E] text-lg font-extrabold text-white shadow-sm sm:h-16 sm:w-16 sm:text-xl">
            {initials || <User className="h-7 w-7" />}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
                {name || "My Account"}
              </h1>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#E6F4F1] px-2.5 py-0.5 text-[11px] font-bold text-[#128C7E]">
                <CheckCircle2 className="h-3 w-3" />
                Verified Customer
              </span>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 sm:text-sm">
              {phone && (
                <span className="inline-flex items-center gap-1">
                  <Phone className="h-3.5 w-3.5 text-[#128C7E]" />
                  {phone}
                </span>
              )}
              {email && (
                <span className="inline-flex items-center gap-1">
                  <Mail className="h-3.5 w-3.5 text-[#F05C4F]" />
                  {email}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/account/orders"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#128C7E] bg-white px-4 py-2 text-xs font-bold text-[#128C7E] shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#128C7E] hover:text-white active:scale-95"
          >
            <Package className="h-4 w-4" />
            <span>Order History</span>
          </Link>
          <Link
            href="/my-wishlist"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#F05C4F] hover:text-[#F05C4F] active:scale-95"
          >
            <Heart className="h-4 w-4" />
            <span>Wishlist</span>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-red-300 hover:bg-red-50 hover:text-red-600 active:scale-95"
          >
            <LogOut className="h-4 w-4" />
            <span>Logout</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column: Profile Info + Password Security */}
        <div className="space-y-6 lg:col-span-6">
          {/* Profile Card */}
          <form
            onSubmit={handleSaveProfile}
            className="animate-fade-up rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6"
          >
            <div className="mb-4 flex items-center gap-2.5 border-b border-slate-100 pb-3.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FEF2F2] text-[#F05C4F]">
                <User className="h-4.5 w-4.5" />
              </span>
              <div>
                <h2 className="text-base font-bold text-slate-900 sm:text-lg">
                  Profile Details
                </h2>
                <p className="text-xs text-slate-500">
                  Update your name and contact email
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label
                  htmlFor="profile-name"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Full Name
                </label>
                <div className="flex h-11 items-center rounded-lg border border-slate-300 bg-white px-3 transition-all focus-within:border-[#128C7E] focus-within:ring-4 focus-within:ring-[#128C7E]/10">
                  <User className="mr-2.5 h-4 w-4 text-slate-400" />
                  <input
                    id="profile-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full text-sm text-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="profile-phone"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Phone Number
                </label>
                <div className="flex h-11 items-center rounded-lg border border-slate-200 bg-slate-50 px-3">
                  <Phone className="mr-2.5 h-4 w-4 text-slate-400" />
                  <input
                    id="profile-phone"
                    type="text"
                    disabled
                    value={phone}
                    className="w-full bg-transparent text-sm text-slate-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="profile-email"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Email Address
                </label>
                <div className="flex h-11 items-center rounded-lg border border-slate-300 bg-white px-3 transition-all focus-within:border-[#128C7E] focus-within:ring-4 focus-within:ring-[#128C7E]/10">
                  <Mail className="mr-2.5 h-4 w-4 text-slate-400" />
                  <input
                    id="profile-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={savingProfile}
                className="inline-flex h-10 items-center justify-center rounded-xl bg-[#128C7E] px-5 text-sm font-bold text-white shadow-xs transition-all duration-200 hover:bg-[#0e7367] hover:shadow-sm active:scale-[0.98] disabled:opacity-60"
              >
                {savingProfile ? "Saving..." : "Save Profile Changes"}
              </button>
            </div>
          </form>

          {/* Change Password Card */}
          <form
            onSubmit={handleChangePassword}
            className="animate-fade-up rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6"
          >
            <div className="mb-4 flex items-center gap-2.5 border-b border-slate-100 pb-3.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E6F4F1] text-[#128C7E]">
                <KeyRound className="h-4.5 w-4.5" />
              </span>
              <div>
                <h2 className="text-base font-bold text-slate-900 sm:text-lg">
                  Security &amp; Password
                </h2>
                <p className="text-xs text-slate-500">
                  Change your account password anytime
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label
                  htmlFor="current-password"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Current Password *
                </label>
                <PasswordInput
                  id="current-password"
                  name="currentPassword"
                  autoComplete="current-password"
                  required
                  placeholder="Enter your current password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  leadingIcon={<Lock className="h-4 w-4 text-slate-400" />}
                />
              </div>

              <div>
                <label
                  htmlFor="new-password"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  New Password * (min 8 characters)
                </label>
                <PasswordInput
                  id="new-password"
                  name="newPassword"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  placeholder="Enter new strong password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  leadingIcon={<ShieldCheck className="h-4 w-4 text-slate-400" />}
                />
              </div>

              <div>
                <label
                  htmlFor="confirm-new-password"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Confirm New Password *
                </label>
                <PasswordInput
                  id="confirm-new-password"
                  name="confirmPassword"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  placeholder="Re-enter new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  leadingIcon={<ShieldCheck className="h-4 w-4 text-slate-400" />}
                />
              </div>

              <button
                type="submit"
                disabled={savingPassword}
                className="inline-flex h-10 items-center justify-center rounded-xl bg-[#F05C4F] px-5 text-sm font-bold text-white shadow-xs transition-all duration-200 hover:bg-[#df4d40] hover:shadow-sm active:scale-[0.98] disabled:opacity-60"
              >
                {savingPassword ? "Updating Password..." : "Update Password"}
              </button>
            </div>
          </form>
        </div>

        {/* Right Column: Saved Addresses */}
        <div className="lg:col-span-6">
          <div className="animate-fade-up rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6">
            <div className="mb-4 flex items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E6F4F1] text-[#128C7E]">
                  <MapPin className="h-4.5 w-4.5" />
                </span>
                <div>
                  <h2 className="text-base font-bold text-slate-900 sm:text-lg">
                    Saved Addresses
                  </h2>
                  <p className="text-xs text-slate-500">
                    Manage your delivery locations for faster checkout
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAddrFormOpen((v) => !v)}
                className="inline-flex items-center gap-1 rounded-xl bg-[#F05C4F] px-3.5 py-2 text-xs font-bold text-white shadow-2xs transition-all duration-200 hover:bg-[#df4d40] active:scale-95"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Address</span>
              </button>
            </div>

            {addrFormOpen && (
              <form
                onSubmit={handleAddAddress}
                className="animate-fade-up mb-4 space-y-3 rounded-xl border border-slate-200 bg-slate-50/80 p-4"
              >
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <input
                    type="text"
                    required
                    placeholder="Label (Home / Office)"
                    value={addrLabel}
                    onChange={(e) => setAddrLabel(e.target.value)}
                    className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-xs focus:border-[#128C7E] focus:outline-none"
                  />
                  <input
                    type="text"
                    required
                    placeholder="City"
                    value={addrCity}
                    onChange={(e) => setAddrCity(e.target.value)}
                    className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-xs focus:border-[#128C7E] focus:outline-none"
                  />
                </div>
                <textarea
                  required
                  rows={2}
                  placeholder="Complete street address, house, road..."
                  value={addrLine}
                  onChange={(e) => setAddrLine(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white p-3 text-xs focus:border-[#128C7E] focus:outline-none"
                />
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setAddrFormOpen(false)}
                    className="rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingAddress}
                    className="rounded-lg bg-[#128C7E] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#0e7367] disabled:opacity-60"
                  >
                    {savingAddress ? "Saving..." : "Save Address"}
                  </button>
                </div>
              </form>
            )}

            {addresses.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-8 text-center">
                <MapPin className="mx-auto mb-2 h-8 w-8 text-slate-300" />
                <p className="text-sm font-medium text-slate-600">
                  No saved addresses yet.
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Add a home or office delivery address for one-click checkout.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {addresses.map((addr) => (
                  <div
                    key={addr.id}
                    className="group flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 transition-all duration-200 hover:border-[#128C7E]/40 hover:shadow-sm"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-slate-900">
                          {addr.label}
                        </span>
                        {addr.isDefault && (
                          <span className="rounded-full bg-[#E6F4F1] px-2.5 py-0.5 text-[10px] font-bold text-[#128C7E]">
                            Default
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">
                        {addr.addressLine}, {addr.city}
                      </p>
                      <p className="mt-1 text-xs font-medium text-slate-500">
                        {addr.phone}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDeleteAddress(addr.id)}
                      aria-label="Delete address"
                      className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
