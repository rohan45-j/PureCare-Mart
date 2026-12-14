"use client";

import React, { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Info, Lock, ShieldCheck, XCircle } from "lucide-react";
import { formatBdt } from "@/lib/utils/format";

const PROVIDERS: Record<
  string,
  { name: string; logo: string; color: string; note: string }
> = {
  BKASH: {
    name: "bKash",
    logo: "/payments/bkash.svg",
    color: "#E2136E",
    note: "bKash Tokenized Checkout",
  },
  NAGAD: {
    name: "Nagad",
    logo: "/payments/nagad.svg",
    color: "#EE7623",
    note: "Nagad Online Payment",
  },
  SSLCOMMERZ: {
    name: "SSLCommerz",
    logo: "/payments/sslcommerz.svg",
    color: "#0C4A8A",
    note: "SSLCommerz Hosted Checkout",
  },
};

function SandboxCheckout() {
  const sp = useSearchParams();
  const orderNumber = sp.get("orderNumber") ?? "";
  const providerKey = (sp.get("provider") ?? "").toUpperCase();
  const amount = Number(sp.get("amount") ?? 0);

  const provider = PROVIDERS[providerKey];

  if (!orderNumber || !provider || !Number.isFinite(amount)) {
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-full bg-red-50">
            <XCircle className="h-7 w-7 text-red-500" />
          </div>
          <h1 className="text-lg font-bold text-slate-900">
            Invalid payment session
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            This sandbox payment link is incomplete or has expired.
          </p>
          <Link
            href="/checkout"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-slate-800"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Checkout
          </Link>
        </div>
      </div>
    );
  }

  const callbackBase = `/api/payments/sandbox/callback?orderNumber=${encodeURIComponent(
    orderNumber
  )}&provider=${providerKey}`;

  return (
    <div className="min-h-[70vh] bg-gradient-to-b from-slate-50 via-white to-white py-10 sm:py-14">
      <div className="mx-auto w-full max-w-md px-4">
        {/* Sandbox notice */}
        <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <p className="text-[12px] leading-relaxed text-amber-800">
            <span className="font-bold">Sandbox / test mode.</span> This screen
            simulates the payment gateway. No real money is charged and no card
            or wallet details are collected.
          </p>
        </div>

        <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04),0_24px_60px_-30px_rgba(15,23,42,0.35)]">
          {/* Gateway header */}
          <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-5 py-4">
            <div className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-slate-500" />
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Secure Checkout
              </span>
            </div>
            <span className="rounded-full bg-slate-900 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white">
              Test Mode
            </span>
          </div>

          <div className="px-5 py-6 sm:px-7">
            {/* Provider logo */}
            <div className="flex flex-col items-center">
              <div
                className="flex h-16 w-full max-w-[190px] items-center justify-center rounded-2xl border border-slate-100 px-4"
                style={{ backgroundColor: `${provider.color}0d` }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={provider.logo}
                  alt={provider.name}
                  className="h-9 w-full object-contain"
                />
              </div>
              <p className="mt-3 text-xs font-semibold text-slate-500">
                {provider.note}
              </p>
            </div>

            {/* Amount */}
            <div className="mt-6 rounded-2xl bg-slate-50 px-4 py-5 text-center">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Amount to pay
              </p>
              <p
                className="mt-1 text-3xl font-black tracking-tight"
                style={{ color: provider.color }}
              >
                {formatBdt(amount)}
              </p>
              <p className="mt-2 text-[11px] font-medium text-slate-500">
                Order <span className="font-bold text-slate-700">{orderNumber}</span>
              </p>
            </div>

            {/* Actions */}
            <div className="mt-6 space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  window.location.href = `${callbackBase}&status=success`;
                }}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3.5 text-sm font-bold text-white shadow-md transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg active:scale-[0.99]"
                style={{ backgroundColor: provider.color }}
              >
                <ShieldCheck className="h-4 w-4" />
                Pay Now (Simulated)
              </button>

              <button
                type="button"
                onClick={() => {
                  window.location.href = `${callbackBase}&status=cancel`;
                }}
                className="inline-flex w-full items-center justify-center rounded-xl border border-slate-200 px-5 py-3 text-sm font-bold text-slate-600 transition-colors hover:border-slate-300 hover:bg-slate-50"
              >
                Cancel payment
              </button>
            </div>

            <p className="mt-5 text-center text-[11px] leading-relaxed text-slate-500">
              Pressing “Pay Now” marks the order as paid so you can test the full
              order flow. Replace this simulator with real credentials by
              following{" "}
              <span className="font-semibold text-slate-700">
                docs/PAYMENT-GATEWAY-INTEGRATION.md
              </span>
              .
            </p>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-center gap-2 text-[11px] font-medium text-slate-500">
          <ShieldCheck className="h-4 w-4 text-[#128C7E]" />
          <span>Sandbox transactions are logged in Admin → Payments</span>
        </div>
      </div>
    </div>
  );
}

export default function SandboxPaymentPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-md px-4 py-16 text-center text-sm text-slate-500">
          Loading sandbox gateway…
        </div>
      }
    >
      <SandboxCheckout />
    </Suspense>
  );
}
