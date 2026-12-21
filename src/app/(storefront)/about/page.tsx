import React from "react";
import { prisma } from "@/lib/db/prisma";
import { getServerI18n } from "@/lib/i18n/server";
import { sanitizeRichHtml } from "@/lib/utils/sanitize";

export const dynamic = "force-dynamic";

export default async function AboutPage() {
  const { locale, tLabel } = await getServerI18n();
  let page: { title: string; contentHtml: string } | null = null;
  try {
    page = await prisma.page.findFirst({
      where: { slug: "about", isPublished: true },
      select: { title: true, contentHtml: true },
    });
  } catch {
    // fallback below
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 md:p-10">
        <h1 className="text-2xl font-bold text-[#222222] md:text-3xl">
          {tLabel(page?.title ?? "About Us")}
        </h1>
        {page?.contentHtml ? (
          <div
            className="prose mt-5 max-w-none text-sm leading-relaxed text-slate-700"
            dangerouslySetInnerHTML={{
              __html: sanitizeRichHtml(page.contentHtml),
            }}
          />
        ) : locale === "bn" ? (
          <div className="mt-5 space-y-4 text-sm leading-relaxed text-slate-600">
            <p>
              বাংলাদেশে আসল বেবি ডায়াপার, মৃদু ওয়াইপস, শিশু খাদ্য, প্রাপ্তবয়স্কদের ডায়াপার ও পারিবারিক যত্নের পণ্যের নির্ভরযোগ্য অনলাইন স্টোর।
            </p>
            <p>
              স্বচ্ছ মূল্য, সারা দেশে দ্রুত ও নির্ভরযোগ্য ডেলিভারি এবং আন্তরিক কাস্টমার সাপোর্টের মাধ্যমে দৈনন্দিন পারিবারিক যত্নকে সহজ করাই আমাদের লক্ষ্য।
            </p>
          </div>
        ) : (
          <div className="mt-5 space-y-4 text-sm leading-relaxed text-slate-600">
            <p>
              We are a dedicated online store for genuine baby diapers, gentle wipes, infant nutrition, adult care, and family wellness essentials across Bangladesh.
            </p>
            <p>
              Our mission is to make everyday parenting and caregiving effortless with transparent pricing, reliable nationwide shipping, and responsive customer support.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
