"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  Lock,
  MapPin,
  PackageCheck,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  User,
} from "lucide-react";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { useLocale } from "@/components/i18n/LocaleProvider";
import {
  useStorefront,
  type CustomerSessionDto,
} from "@/components/storefront/StorefrontProviders";

function BangladeshFlagIcon() {
  return (
    <svg
      viewBox="0 0 24 16"
      className="h-3.5 w-5 shrink-0 rounded-[2px] shadow-2xs"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect width="24" height="16" fill="#006A4E" />
      <circle cx="10.5" cy="8" r="4.8" fill="#F42A41" />
    </svg>
  );
}

export function PhoneOtpAuthCard({
  variant = "page",
  initialPhone = "",
  autoSendOnMount = false,
  onVerified,
}: {
  variant?: "page" | "checkout" | "modal";
  initialPhone?: string;
  autoSendOnMount?: boolean;
  onVerified?: (customer?: CustomerSessionDto) => void;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { locale, t } = useLocale();
  const { refreshAuth, refreshCart, refreshAddresses, notify } = useStorefront();

  const [step, setStep] = useState<"phone" | "otp">("phone");
  const [phone, setPhone] = useState(initialPhone);
  const [otp, setOtp] = useState("");
  const [challengeToken, setChallengeToken] = useState<string | undefined>(
    undefined
  );
  const [testOtpPreview, setTestOtpPreview] = useState<string | null>(null);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [resendSeconds, setResendSeconds] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Optional legacy Email + Password fallback (only shown on page variant if toggled)
  const [showPasswordLogin, setShowPasswordLogin] = useState(false);
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [loggingInPassword, setLoggingInPassword] = useState(false);

  const autoVerifyTriggeredRef = useRef<string | null>(null);
  const autoSendTriggeredRef = useRef(false);

  useEffect(() => {
    if (autoSendOnMount && initialPhone && !autoSendTriggeredRef.current) {
      autoSendTriggeredRef.current = true;
      setPhone(initialPhone);
      void requestOtp(initialPhone);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoSendOnMount, initialPhone]);

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const timer = setTimeout(
      () => setResendSeconds((s) => Math.max(0, s - 1)),
      1000
    );
    return () => clearTimeout(timer);
  }, [resendSeconds]);

  async function requestOtp(targetPhone: string) {
    setErrorMsg(null);
    setSendingOtp(true);
    try {
      const res = await fetch("/api/auth/otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: targetPhone }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        const msg =
          json.error?.message || "Unable to send OTP. Please check the number.";
        setErrorMsg(msg);
        notify(msg, "error");
        return false;
      }

      setPhone(json.data.phone ?? targetPhone);
      setChallengeToken(json.data.challengeToken);
      setTestOtpPreview(json.data.testOtpPreview ?? null);
      setOtp("");
      autoVerifyTriggeredRef.current = null;
      setResendSeconds(45);
      setStep("otp");
      notify(
        json.data.mode === "test"
          ? "Test OTP ready! Enter the 6-digit code."
          : `OTP sent to ${json.data.phone}`
      );
      return true;
    } catch {
      setErrorMsg("Network error while sending OTP");
      notify("Network error while sending OTP", "error");
      return false;
    } finally {
      setSendingOtp(false);
    }
  }

  async function handleSendOtpSubmit(e: React.FormEvent) {
    e.preventDefault();
    await requestOtp(phone);
  }

  async function verifyOtpCode(codeToVerify: string) {
    if (verifyingOtp) return;
    setErrorMsg(null);
    setVerifyingOtp(true);
    try {
      const res = await fetch("/api/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone,
          otp: codeToVerify.trim(),
          ...(challengeToken ? { challengeToken } : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        const msg = json.error?.message || "Invalid OTP code";
        setErrorMsg(msg);
        notify(msg, "error");
        return;
      }

      await Promise.all([refreshAuth(), refreshCart(), refreshAddresses()]);
      notify(
        json.data?.isNewAccount
          ? "Mobile verified! You are signed in."
          : "Welcome back! Mobile verified."
      );

      if (onVerified) {
        onVerified(json.data?.customer as CustomerSessionDto | undefined);
      } else if (variant === "page") {
        const dest = searchParams.get("navigateFrom") || "/account";
        router.push(dest);
      }
    } catch {
      setErrorMsg("Network error while verifying OTP");
      notify("Network error while verifying OTP", "error");
    } finally {
      setVerifyingOtp(false);
    }
  }

  async function handleVerifySubmit(e: React.FormEvent) {
    e.preventDefault();
    await verifyOtpCode(otp);
  }

  function handleOtpInputChange(rawVal: string) {
    const cleaned = rawVal.replace(/\D/g, "").slice(0, 6);
    setOtp(cleaned);
    setErrorMsg(null);
    if (
      cleaned.length === 6 &&
      autoVerifyTriggeredRef.current !== cleaned &&
      !verifyingOtp
    ) {
      autoVerifyTriggeredRef.current = cleaned;
      void verifyOtpCode(cleaned);
    }
  }

  async function handlePasswordLogin(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setLoggingInPassword(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        const msg = json.error?.message || "Invalid credentials";
        setErrorMsg(msg);
        notify(msg, "error");
        return;
      }
      await Promise.all([refreshAuth(), refreshCart(), refreshAddresses()]);
      notify("Welcome back!");
      if (onVerified) {
        onVerified(json.data?.customer as CustomerSessionDto | undefined);
      } else {
        const dest = searchParams.get("navigateFrom") || "/account";
        router.push(dest);
      }
    } catch {
      setErrorMsg("Network error during login");
      notify("Network error during login", "error");
    } finally {
      setLoggingInPassword(false);
    }
  }

  const otpFormContent = (
    <>
      {errorMsg && (
        <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
          {errorMsg}
        </div>
      )}

      {!showPasswordLogin ? (
        step === "phone" ? (
          <form onSubmit={handleSendOtpSubmit} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor={`otp-phone-input-${variant}`}
                className="mb-1.5 block text-xs font-bold text-slate-700"
              >
                {t("auth.mobileLabel")}
              </label>
              <div className="flex h-12 items-center overflow-hidden rounded-xl border border-slate-300 bg-slate-50/70 transition-all focus-within:border-[#F05C4F] focus-within:bg-white focus-within:ring-4 focus-within:ring-[#F05C4F]/10">
                <span className="flex h-full shrink-0 items-center gap-1.5 whitespace-nowrap border-r border-slate-200 bg-slate-100/90 px-3.5 text-xs font-bold text-slate-700">
                  <BangladeshFlagIcon />
                  <span>+88</span>
                </span>
                <input
                  id={`otp-phone-input-${variant}`}
                  name="phone"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel"
                  required
                  autoFocus={variant === "page"}
                  placeholder="017XXXXXXXX"
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    setErrorMsg(null);
                  }}
                  className="h-full w-full bg-transparent px-3.5 text-sm font-semibold text-slate-900 placeholder:font-normal placeholder:text-slate-400 focus:outline-none"
                />
              </div>
              <p className="mt-1.5 text-[11px] text-slate-400">
                {t("auth.noPasswordHint")}
              </p>
            </div>

            <button
              type="submit"
              disabled={sendingOtp}
              className="flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#F05C4F] to-[#ff6b5d] text-sm font-bold text-white shadow-md shadow-[#F05C4F]/20 transition-all hover:opacity-95 disabled:opacity-60"
            >
              <KeyRound className="h-4 w-4" />
              <span>
                {sendingOtp ? t("auth.sendingOtp") : t("auth.sendOtp")}
              </span>
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifySubmit} className="mt-5 space-y-4">
            {testOtpPreview && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 shrink-0 text-amber-600" />
                  <span>
                    <b>Test Mode OTP:</b>{" "}
                    <code className="rounded bg-white px-1.5 py-0.5 font-mono text-sm font-black tracking-widest text-slate-900">
                      {testOtpPreview}
                    </code>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleOtpInputChange(testOtpPreview)}
                  className="shrink-0 cursor-pointer rounded-lg bg-amber-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-amber-700"
                >
                  Fill &amp; Verify
                </button>
              </div>
            )}

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor={`otp-code-input-${variant}`}
                  className="text-xs font-bold text-slate-700"
                >
                  {t("auth.enterOtp")}
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setStep("phone");
                    setOtp("");
                    setErrorMsg(null);
                    autoVerifyTriggeredRef.current = null;
                  }}
                  className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-bold text-[#128C7E] hover:underline"
                >
                  <ArrowLeft className="h-3 w-3" />
                  {t("auth.changeNumber")} ({phone})
                </button>
              </div>

              <input
                id={`otp-code-input-${variant}`}
                name="otp"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                required
                autoFocus
                placeholder="• • • • • •"
                value={otp}
                onChange={(e) => handleOtpInputChange(e.target.value)}
                className="h-12 w-full rounded-xl border border-slate-300 bg-slate-50/70 px-4 text-center font-mono text-xl font-extrabold tracking-[0.4em] text-slate-900 transition-all placeholder:tracking-[0.25em] placeholder:text-slate-300 focus:border-[#128C7E] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#128C7E]/10"
              />
            </div>

            <button
              type="submit"
              disabled={verifyingOtp || otp.length !== 6}
              className="flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#128C7E] text-sm font-bold text-white shadow-md shadow-[#128C7E]/20 transition-all hover:bg-[#0e7367] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>
                {verifyingOtp ? t("auth.verifying") : t("auth.verifyConfirm")}
              </span>
            </button>

            <div className="flex items-center justify-between pt-1 text-xs">
              <span className="text-slate-500">
                {locale === "bn" ? "কোড পাননি?" : "Didn't receive the code?"}
              </span>
              {resendSeconds > 0 ? (
                <span className="font-semibold text-slate-400">
                  {t("auth.resendIn", { seconds: resendSeconds })}
                </span>
              ) : (
                <button
                  type="button"
                  disabled={sendingOtp}
                  onClick={() => void requestOtp(phone)}
                  className="inline-flex cursor-pointer items-center gap-1 font-bold text-[#F05C4F] hover:underline disabled:opacity-60"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>{t("auth.resendOtp")}</span>
                </button>
              )}
            </div>
          </form>
        )
      ) : (
        <form onSubmit={handlePasswordLogin} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="customer-identifier"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Email or Phone No *
            </label>
            <div className="flex h-11 items-center rounded-xl border border-slate-300 px-3 focus-within:border-[#F05C4F]">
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
            disabled={loggingInPassword}
            className="h-11 w-full rounded-xl bg-[#F05C4F] text-sm font-bold text-white transition-colors hover:bg-[#df4d40] disabled:opacity-60"
          >
            {loggingInPassword ? "Signing in..." : "Login with Password"}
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
      )}
    </>
  );

  // Compact content for Modal Popup inside /checkout (avoids nested cards/forms)
  if (variant === "modal") {
    return (
      <div>
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-[#F05C4F] to-[#ff7d70] text-white shadow-sm">
            <Smartphone className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-base font-bold text-slate-900 sm:text-lg">
              {t("auth.modalTitle")}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {step === "phone"
                ? t("auth.modalSub")
                : `${t("auth.otpSentTo")} ${phone}`}
            </p>
          </div>
        </div>
        {otpFormContent}
      </div>
    );
  }

  // Embedded inline verification gate inside /checkout
  if (variant === "checkout") {
    return (
      <div className="rounded-3xl border border-[#F05C4F]/25 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_12px_32px_-16px_rgba(15,23,42,0.18)] sm:p-6">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-[#F05C4F] to-[#ff7d70] text-sm font-bold text-white shadow-sm">
            <Smartphone className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-base font-bold text-slate-900 sm:text-lg">
              Verify Your Mobile Number First
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {step === "phone"
                ? "Enter your mobile number to verify via OTP before entering your name & delivery address"
                : `Enter the 6-digit OTP sent to ${phone} to unlock delivery address & place order`}
            </p>
          </div>
        </div>
        {otpFormContent}
      </div>
    );
  }

  // Full modern split-panel Login page UI
  return (
    <div className="bg-gradient-to-b from-slate-50/80 via-white to-[#E6F4F1]/30 px-4 py-8 sm:py-12">
      <div className="mx-auto grid max-w-4xl grid-cols-1 overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-[0_2px_6px_rgba(15,23,42,0.04),0_20px_50px_-24px_rgba(15,23,42,0.22)] md:grid-cols-12">
        {/* Left Feature Showcase Panel */}
        <div className="hidden flex-col justify-between bg-gradient-to-br from-[#0F766E] via-[#128C7E] to-[#16a08f] p-8 text-white md:col-span-5 md:flex">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold tracking-wide text-white backdrop-blur-xs">
              <ShieldCheck className="h-3.5 w-3.5" />
              PureCare Mart Account
            </span>
            <h2 className="mt-5 text-2xl font-black leading-tight tracking-tight">
              Fast, Simple &amp; Secure Mobile Access
            </h2>
            <p className="mt-2.5 text-xs leading-relaxed text-emerald-50/90">
              Sign in or create your account in seconds with a one-time SMS
              verification code.
            </p>
          </div>

          <ul className="my-8 space-y-3.5 text-xs">
            <li className="flex items-start gap-2.5">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-white/15">
                <Smartphone className="h-4 w-4" />
              </span>
              <div>
                <p className="font-bold text-white">One-Step Mobile OTP</p>
                <p className="text-[11px] text-emerald-50/80">
                  No password or separate sign-up hassle
                </p>
              </div>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-white/15">
                <MapPin className="h-4 w-4" />
              </span>
              <div>
                <p className="font-bold text-white">Saved Addresses</p>
                <p className="text-[11px] text-emerald-50/80">
                  Home, Office &amp; Hometown auto-filled on checkout
                </p>
              </div>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-white/15">
                <PackageCheck className="h-4 w-4" />
              </span>
              <div>
                <p className="font-bold text-white">Instant Order Tracking</p>
                <p className="text-[11px] text-emerald-50/80">
                  Track status, parcel weight &amp; past orders
                </p>
              </div>
            </li>
          </ul>

          <p className="text-[11px] text-emerald-50/75">
            100% Authentic Baby &amp; Family Care Essentials
          </p>
        </div>

        {/* Right Form Panel */}
        <div className="flex flex-col justify-center p-6 sm:p-8 md:col-span-7 md:p-10">
          <div className="flex items-center gap-3 md:block">
            <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-[#F05C4F] to-[#ff7d70] text-white shadow-sm md:mb-3">
              <Smartphone className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
                {showPasswordLogin
                  ? t("auth.signInEmail")
                  : t("auth.signInTitle")}
              </h1>
              <p className="mt-0.5 text-xs text-slate-500">
                {showPasswordLogin
                  ? t("auth.haveEmailPassword")
                  : step === "phone"
                    ? t("auth.signInSub")
                    : `${t("auth.otpSentTo")} ${phone}`}
              </p>
            </div>
          </div>

          {otpFormContent}

          <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 text-[11px] text-slate-400">
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="h-3.5 w-3.5 text-[#128C7E]" />
              {locale === "bn" ? "ভেরিফাইড মোবাইল চেকআউট" : "Verified Mobile Checkout"}
            </span>
            <button
              type="button"
              onClick={() => {
                setShowPasswordLogin((v) => !v);
                setErrorMsg(null);
              }}
              className="cursor-pointer font-semibold text-slate-500 hover:text-[#128C7E]"
            >
              {showPasswordLogin ? t("auth.useMobileOtp") : t("auth.haveEmailPassword")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
