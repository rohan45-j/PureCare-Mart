"use client";

import React, { Suspense } from "react";
import { PhoneOtpAuthCard } from "@/components/storefront/PhoneOtpAuthCard";

export default function CustomerLoginPage() {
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
