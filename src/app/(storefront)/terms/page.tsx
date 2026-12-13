import React from "react";
import { prisma } from "@/lib/db/prisma";
import { sanitizeRichHtml } from "@/lib/utils/sanitize";

export const dynamic = "force-dynamic";

export default async function TermsPage() {
  let page: { title: string; contentHtml: string } | null = null;
  try {
    page = await prisma.page.findFirst({
      where: { slug: "terms", isPublished: true },
      select: { title: true, contentHtml: true },
    });
  } catch {
    // fallback below
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 md:p-10">
        <h1 className="text-2xl font-bold text-[#222222] md:text-3xl">
          {page?.title ?? "Terms & Conditions"}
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
              All prices are listed in Bangladeshi Taka (৳) and include applicable store discounts. Orders are subject to stock availability and address confirmation.
            </p>
            <p>
              Sealed, unopened packs may be returned or exchanged within 7 days of delivery in accordance with our return policy.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
