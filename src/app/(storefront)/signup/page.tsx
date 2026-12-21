"use client";

import React, { Suspense } from "react";
import { PhoneOtpAuthCard } from "@/components/storefront/PhoneOtpAuthCard";

/**
 * Unified Customer Auth: /signup renders the exact same instant Mobile OTP
 * login/auto-registration flow so customers never face separate sign-up steps.
 */
export default function CustomerSignupPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-md px-4 py-12 text-center text-sm text-slate-400">
          Loading sign-in form...
        </div>
      }
    >
      <PhoneOtpAuthCard />
    </Suspense>
  );
}
