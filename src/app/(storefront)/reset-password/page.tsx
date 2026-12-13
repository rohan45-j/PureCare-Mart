"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Lock } from "lucide-react";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { useStorefront } from "@/components/storefront/StorefrontProviders";

function ResetPasswordForm() {
  const router = useRouter();
  const sp = useSearchParams();
  const { notify } = useStorefront();
  const token = sp.get("token") ?? "";

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (password !== confirmPassword) {
      notify("Passwords do not match", "error");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        notify(json.error?.message || "Invalid or expired reset link", "error");
        return;
      }
      notify("Password updated! Please sign in.");
      router.push("/login");
    } finally {
      setLoading(false);
    }
  }

  if (!token) {
    return (
      <p className="mt-6 text-center text-sm text-red-600">
        Missing reset token. Please request a new password reset link.
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="mt-6 space-y-4">
      <PasswordInput
        required
        minLength={8}
        autoComplete="new-password"
        placeholder="New password (min 8 characters)"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        leadingIcon={<Lock className="h-4 w-4 text-slate-400" />}
      />

      <PasswordInput
        required
        minLength={8}
        autoComplete="new-password"
        placeholder="Confirm new password"
        value={confirmPassword}
        onChange={(e) => setConfirmPassword(e.target.value)}
        leadingIcon={<Lock className="h-4 w-4 text-slate-400" />}
      />

      <button
        type="submit"
        disabled={loading}
        className="h-11 w-full rounded-[4px] bg-[#128C7E] text-sm font-bold text-white hover:bg-[#0e7367] disabled:opacity-60"
      >
        {loading ? "Resetting..." : "Update Password"}
      </button>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="mx-auto flex max-w-md px-4 py-12">
      <div className="w-full rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">
        <h1 className="text-center text-2xl font-bold text-[#222222]">
          Reset Password
        </h1>
        <Suspense fallback={<div className="mt-6 text-center text-sm">Loading...</div>}>
          <ResetPasswordForm />
        </Suspense>
        <p className="mt-5 text-center text-xs text-slate-600">
          <Link href="/login" className="font-bold text-[#F05C4F] hover:underline">
            Return to Login
          </Link>
        </p>
      </div>
    </div>
  );
}
