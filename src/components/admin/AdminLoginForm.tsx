"use client";

import React, { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Lock, Mail } from "lucide-react";
import { LanguageSwitcher } from "@/components/i18n/LanguageSwitcher";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { PasswordInput } from "@/components/ui/PasswordInput";

export function AdminLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t } = useLocale();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error?.message || "Invalid staff credentials");
        return;
      }

      const dest = searchParams.get("callbackUrl") || "/admin";
      router.push(dest);
      router.refresh();
    } catch {
      setError("Network error while signing in");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-5 space-y-4">
      <div className="flex justify-center">
        <LanguageSwitcher variant="dark" />
      </div>
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
          {error}
        </div>
      )}

      <div>
        <label
          htmlFor="admin-email"
          className="mb-1 block text-xs font-semibold text-slate-300"
        >
          {t("admin.staffEmail")}
        </label>
        <div className="flex h-11 items-center rounded-lg border border-slate-700 bg-slate-800 px-3 focus-within:border-[#F05C4F]">
          <Mail className="mr-2.5 h-4 w-4 text-slate-400" />
          <input
            id="admin-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            placeholder="admin@store.example"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full bg-transparent text-sm text-white placeholder:text-slate-500 focus:outline-none"
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="admin-password"
          className="mb-1 block text-xs font-semibold text-slate-300"
        >
          {t("admin.password")}
        </label>
        <PasswordInput
          id="admin-password"
          name="password"
          autoComplete="current-password"
          required
          placeholder="••••••••••••"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          variant="dark"
          leadingIcon={<Lock className="h-4 w-4 text-slate-400" />}
        />
      </div>

      <button
        type="submit"
        disabled={loading}
        className="h-11 w-full rounded-lg bg-[#F05C4F] text-sm font-bold text-white transition-colors hover:bg-[#df4d40] disabled:opacity-60"
      >
        {loading ? t("admin.authenticating") : t("admin.signInPortal")}
      </button>
    </form>
  );
}
