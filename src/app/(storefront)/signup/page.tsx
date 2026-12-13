"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock } from "lucide-react";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { useStorefront } from "@/components/storefront/StorefrontProviders";

export default function CustomerSignupPage() {
  const router = useRouter();
  const { refreshAuth, refreshCart, notify } = useStorefront();

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          phone,
          email: email || undefined,
          password,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        notify(json.error?.message || "Registration failed", "error");
        return;
      }

      await Promise.all([refreshAuth(), refreshCart()]);
      notify("Account created successfully!");
      router.push("/account");
    } catch {
      notify("Network error during registration", "error");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto flex max-w-md px-4 py-12">
      <div className="w-full rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">
        <h1 className="text-center text-2xl font-bold text-[#222222]">
          Create Account
        </h1>
        <p className="mt-1 text-center text-xs text-slate-500">
          Register to track orders, save addresses, and manage your wishlist
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Full Name *
            </label>
            <input
              type="text"
              required
              placeholder="Your name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-11 w-full rounded border border-slate-300 px-3 text-sm focus:border-[#F05C4F] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Phone Number *
            </label>
            <input
              type="tel"
              required
              placeholder="01XXXXXXXXX"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="h-11 w-full rounded border border-slate-300 px-3 text-sm focus:border-[#F05C4F] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Email (Optional)
            </label>
            <input
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-11 w-full rounded border border-slate-300 px-3 text-sm focus:border-[#F05C4F] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="signup-password"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Password * (min 8 characters)
            </label>
            <PasswordInput
              id="signup-password"
              name="password"
              autoComplete="new-password"
              required
              minLength={8}
              placeholder="Create a strong password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              leadingIcon={<Lock className="h-4 w-4 text-slate-400" />}
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="h-11 w-full rounded-[4px] bg-[#128C7E] text-sm font-bold text-white transition-colors hover:bg-[#0e7367] disabled:opacity-60"
          >
            {submitting ? "Creating account..." : "Register"}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-slate-600">
          Already have an account?{" "}
          <Link
            href="/login"
            className="font-bold text-[#F05C4F] hover:underline"
          >
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
