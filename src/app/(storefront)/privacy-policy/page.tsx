import React from "react";
import { prisma } from "@/lib/db/prisma";
import { sanitizeRichHtml } from "@/lib/utils/sanitize";

export const dynamic = "force-dynamic";

export default async function PrivacyPolicyPage() {
  let page: { title: string; contentHtml: string } | null = null;
  try {
    page = await prisma.page.findFirst({
      where: { slug: "privacy-policy", isPublished: true },
      select: { title: true, contentHtml: true },
    });
  } catch {
    // fallback below
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 md:p-10">
        <h1 className="text-2xl font-bold text-[#222222] md:text-3xl">
          {page?.title ?? "Privacy Policy"}
        </h1>
        {page?.contentHtml ? (
          <div
            className="prose mt-5 max-w-none text-sm leading-relaxed text-slate-700"
            dangerouslySetInnerHTML={{
              __html: sanitizeRichHtml(page.contentHtml),
            }}
          />
        ) : (
          <div className="mt-5 space-y-4 text-sm leading-relaxed text-slate-600">
            <p>
              We collect only the information required to process, ship, and support your orders (such as your name, phone number, delivery address, and optional email).
            </p>
            <p>
              We never sell or rent your personal data to third parties. Payment verification is handled securely through authorized payment partners.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
