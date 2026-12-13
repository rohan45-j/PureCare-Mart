"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Mail } from "lucide-react";
import { useStorefront } from "@/components/storefront/StorefrontProviders";

export default function ForgotPasswordPage() {
  const { notify } = useStorefront();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        notify(json.error?.message || "Request failed", "error");
        return;
      }
      setSent(true);
      notify("Reset instructions sent if account exists.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto flex max-w-md px-4 py-12">
      <div className="w-full rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">
        <h1 className="text-center text-2xl font-bold text-[#222222]">
          Forgot Password
        </h1>
        <p className="mt-1 text-center text-xs text-slate-500">
          Enter your registered email to receive a password reset link
        </p>

        {sent ? (
          <div className="mt-6 rounded-xl border border-emerald-200 bg-[#E6F4F1]/50 p-4 text-center text-sm text-[#128C7E]">
            Check your email inbox for a password reset link (valid for 30 minutes).
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div className="flex h-11 items-center rounded border border-slate-300 px-3 focus-within:border-[#F05C4F]">
              <Mail className="mr-2 h-4 w-4 text-slate-400" />
              <input
                type="email"
                required
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full text-sm focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="h-11 w-full rounded-[4px] bg-[#F05C4F] text-sm font-bold text-white hover:bg-[#df4d40] disabled:opacity-60"
            >
              {loading ? "Sending..." : "Send Reset Link"}
            </button>
          </form>
        )}

        <p className="mt-5 text-center text-xs text-slate-600">
          Remembered your password?{" "}
          <Link href="/login" className="font-bold text-[#128C7E] hover:underline">
            Back to Login
          </Link>
        </p>
      </div>
    </div>
  );
}
