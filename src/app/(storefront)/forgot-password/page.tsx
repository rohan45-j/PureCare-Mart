"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, KeyRound, Lock, Mail, RotateCcw } from "lucide-react";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { useStorefront } from "@/components/storefront/StorefrontProviders";

type Step = "email" | "otp" | "password" | "done";

export default function ForgotPasswordPage() {
  const router = useRouter();
  const { notify } = useStorefront();

  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  async function requestOtp(e?: React.FormEvent) {
    if (e) e.preventDefault();
    if (!email.trim()) return;
    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        notify(json.error?.message || "Failed to send OTP", "error");
        return;
      }
      setStep("otp");
      setCooldown(60);
      notify("If an account exists, a 6-digit OTP has been sent to your email.");
    } finally {
      setLoading(false);
    }
  }

  async function verifyOtp(e: React.FormEvent) {
    e.preventDefault();
    const cleanOtp = otp.trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      notify("Please enter the 6-digit OTP code", "error");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/verify-reset-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), otp: cleanOtp }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        notify(json.error?.message || "Invalid or expired OTP", "error");
        return;
      }
      setStep("password");
      notify("OTP verified! Set your new password.");
    } finally {
      setLoading(false);
    }
  }

  async function handleResetPassword(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8) {
      notify("Password must be at least 8 characters", "error");
      return;
    }
    if (password !== confirmPassword) {
      notify("Passwords do not match", "error");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          otp: otp.trim(),
          password,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        notify(json.error?.message || "Failed to reset password", "error");
        return;
      }
      setStep("done");
      notify("Password updated! You can now sign in.");
      setTimeout(() => router.push("/login"), 1200);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto flex max-w-md px-4 py-12">
      <div className="w-full rounded-3xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">
        <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-[#E6F4F1] text-[#128C7E]">
          {step === "done" ? (
            <CheckCircle2 className="h-6 w-6" />
          ) : step === "otp" ? (
            <KeyRound className="h-6 w-6" />
          ) : step === "password" ? (
            <Lock className="h-6 w-6" />
          ) : (
            <Mail className="h-6 w-6" />
          )}
        </div>

        <h1 className="text-center text-2xl font-extrabold text-[#222222]">
          {step === "email" && "Forgot Password"}
          {step === "otp" && "Enter Verification OTP"}
          {step === "password" && "Set New Password"}
          {step === "done" && "Password Updated"}
        </h1>
        <p className="mt-1 text-center text-xs text-slate-500">
          {step === "email" &&
            "Enter your registered email to receive a 6-digit OTP code"}
          {step === "otp" &&
            `We sent a 6-digit code to ${email} (valid for 15 minutes)`}
          {step === "password" &&
            "Create a strong new password (minimum 8 characters)"}
          {step === "done" && "Redirecting you to login..."}
        </p>

        {/* Step Indicator */}
        {step !== "done" && (
          <div className="mt-5 flex items-center justify-center gap-2 text-[11px] font-bold">
            {(["email", "otp", "password"] as const).map((s, idx) => {
              const active = step === s;
              const passed =
                (step === "otp" && idx === 0) ||
                (step === "password" && idx < 2);
              return (
                <React.Fragment key={s}>
                  {idx > 0 && <span className="h-px w-6 bg-slate-200" />}
                  <span
                    className={`grid h-6 w-6 place-items-center rounded-full ${
                      active
                        ? "bg-[#F05C4F] text-white"
                        : passed
                          ? "bg-[#128C7E] text-white"
                          : "bg-slate-100 text-slate-400"
                    }`}
                  >
                    {idx + 1}
                  </span>
                </React.Fragment>
              );
            })}
          </div>
        )}

        {step === "email" && (
          <form onSubmit={requestOtp} className="mt-6 space-y-4">
            <div className="flex h-11 items-center rounded-xl border border-slate-300 px-3 focus-within:border-[#F05C4F] focus-within:ring-2 focus-within:ring-[#F05C4F]/15">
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
              className="h-11 w-full rounded-xl bg-[#F05C4F] text-sm font-bold text-white shadow-sm hover:bg-[#df4d40] disabled:opacity-60"
            >
              {loading ? "Sending OTP..." : "Send OTP Code"}
            </button>
          </form>
        )}

        {step === "otp" && (
          <form onSubmit={verifyOtp} className="mt-6 space-y-4">
            <div>
              <label className="mb-1.5 block text-center text-xs font-semibold text-slate-600">
                6-Digit Verification Code
              </label>
              <input
                type="text"
                inputMode="numeric"
                pattern="\d{6}"
                maxLength={6}
                required
                autoFocus
                placeholder="000000"
                value={otp}
                onChange={(e) =>
                  setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
                }
                className="h-12 w-full rounded-xl border border-slate-300 text-center font-mono text-2xl font-extrabold tracking-[0.45em] text-slate-900 focus:border-[#128C7E] focus:outline-none focus:ring-2 focus:ring-[#128C7E]/15"
              />
            </div>

            <button
              type="submit"
              disabled={loading || otp.length !== 6}
              className="h-11 w-full rounded-xl bg-[#128C7E] text-sm font-bold text-white shadow-sm hover:bg-[#0e7367] disabled:opacity-60"
            >
              {loading ? "Verifying..." : "Verify OTP"}
            </button>

            <div className="flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() => {
                  setStep("email");
                  setOtp("");
                }}
                className="font-semibold text-slate-500 hover:text-slate-800"
              >
                Change email
              </button>

              <button
                type="button"
                disabled={cooldown > 0 || loading}
                onClick={() => void requestOtp()}
                className="inline-flex items-center gap-1 font-bold text-[#F05C4F] disabled:opacity-50"
              >
                <RotateCcw className="h-3 w-3" />
                <span>
                  {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend OTP"}
                </span>
              </button>
            </div>
          </form>
        )}

        {step === "password" && (
          <form onSubmit={handleResetPassword} className="mt-6 space-y-4">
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
              className="h-11 w-full rounded-xl bg-[#128C7E] text-sm font-bold text-white shadow-sm hover:bg-[#0e7367] disabled:opacity-60"
            >
              {loading ? "Updating..." : "Update Password"}
            </button>
          </form>
        )}

        {step === "done" && (
          <div className="mt-6 rounded-2xl border border-emerald-200 bg-[#E6F4F1]/60 p-4 text-center text-sm font-medium text-[#128C7E]">
            Your password has been reset successfully.
          </div>
        )}

        <p className="mt-5 text-center text-xs text-slate-600">
          Remembered your password?{" "}
          <Link href="/login" className="font-bold text-[#F05C4F] hover:underline">
            Back to Login
          </Link>
        </p>
      </div>
    </div>
  );
}
