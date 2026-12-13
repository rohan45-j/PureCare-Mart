import React from "react";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";

export function AccessDeniedCard({ permission }: { permission: string }) {
  return (
    <div className="mx-auto mt-12 max-w-md rounded-2xl border border-red-200 bg-white p-8 text-center shadow-sm">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-100 text-red-600">
        <ShieldAlert className="h-6 w-6" />
      </div>
      <h1 className="mt-4 text-xl font-bold text-slate-900">
        403 — Access Denied
      </h1>
      <p className="mt-2 text-sm text-slate-600">
        Your assigned role does not grant{" "}
        <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-semibold">
          {permission}
        </code>{" "}
        permission to access this module.
      </p>
      <Link
        href="/admin"
        className="mt-5 inline-block rounded-lg bg-[#F05C4F] px-5 py-2 text-xs font-bold text-white"
      >
        Return to Dashboard
      </Link>
    </div>
  );
}
