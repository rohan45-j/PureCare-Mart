import React from "react";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db/prisma";
import { sanitizeRichHtml } from "@/lib/utils/sanitize";

export const dynamic = "force-dynamic";

export default async function DynamicCmsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const page = await prisma.page.findFirst({
    where: { slug, isPublished: true },
  });

  if (!page) {
    notFound();
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 md:p-10">
        <h1 className="text-2xl font-bold text-[#222222] md:text-3xl">
          {page.title}
        </h1>
        <div
          className="prose mt-5 max-w-none text-sm leading-relaxed text-slate-700"
          dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(page.contentHtml) }}
        />
      </div>
    </div>
  );
}
