"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Lock, User } from "lucide-react";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { useStorefront } from "@/components/storefront/StorefrontProviders";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refreshAuth, refreshCart, notify } = useStorefront();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        notify(json.error?.message || "Invalid credentials", "error");
        return;
      }

      await Promise.all([refreshAuth(), refreshCart()]);
      notify("Welcome back!");
      const dest = searchParams.get("navigateFrom") || "/account";
      router.push(dest);
    } catch {
      notify("Network error during login", "error");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-6 space-y-4">
      <div>
        <label
          htmlFor="customer-identifier"
          className="mb-1 block text-xs font-semibold text-slate-700"
        >
          Email or Phone No *
        </label>
        <div className="flex h-11 items-center rounded border border-slate-300 px-3 focus-within:border-[#F05C4F]">
          <User className="mr-2 h-4 w-4 text-slate-400" />
          <input
            id="customer-identifier"
            name="identifier"
            type="text"
            autoComplete="username"
            required
            placeholder="01XXXXXXXXX or email@example.com"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            className="w-full text-sm focus:outline-none"
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="customer-password"
          className="mb-1 block text-xs font-semibold text-slate-700"
        >
          Password *
        </label>
        <PasswordInput
          id="customer-password"
          name="password"
          autoComplete="current-password"
          required
          placeholder="Enter your password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          leadingIcon={<Lock className="h-4 w-4 text-slate-400" />}
        />
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="h-11 w-full rounded-[4px] bg-[#F05C4F] text-sm font-bold text-white transition-colors hover:bg-[#df4d40] disabled:opacity-60"
      >
        {submitting ? "Signing in..." : "Login"}
      </button>

      <div className="text-right">
        <Link
          href="/forgot-password"
          className="text-xs font-semibold text-[#128C7E] hover:underline"
        >
          Forgot password?
        </Link>
      </div>
    </form>
  );
}

export default function CustomerLoginPage() {
  return (
    <div className="mx-auto flex max-w-md px-4 py-12">
      <div className="w-full rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">
        <h1 className="text-center text-2xl font-bold text-[#222222]">
          Customer Login
        </h1>
        <p className="mt-1 text-center text-xs text-slate-500">
          Sign in with your phone number or email address
        </p>

        <Suspense
          fallback={
            <div className="mt-6 text-center text-sm text-slate-400">
              Loading form...
            </div>
          }
        >
          <LoginForm />
        </Suspense>

        <p className="mt-5 text-center text-xs text-slate-600">
          Don&apos;t have an account?{" "}
          <Link
            href="/signup"
            className="font-bold text-[#128C7E] hover:underline"
          >
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
