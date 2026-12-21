"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Check, Star, Trash2, X } from "lucide-react";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { AccessDeniedCard } from "@/components/admin/AccessDeniedCard";
import { AdminTablePagination } from "@/components/admin/AdminTablePagination";
import { useAdmin } from "@/components/admin/AdminProviders";
import { useLocale } from "@/components/i18n/LocaleProvider";

interface ReviewDto {
  id: string;
  authorName: string;
  rating: number;
  title: string | null;
  comment: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  adminReply: string | null;
  product: { id: string; title: string; slug: string };
}

export default function AdminReviewsPage() {
  const { hasPermission, notify, confirm } = useAdmin();
  const { locale, tLabel } = useLocale();
  const canRead = hasPermission(PERMISSIONS.REVIEWS_READ);
  const canWrite = hasPermission(PERMISSIONS.REVIEWS_WRITE);
  const canDelete = hasPermission(PERMISSIONS.REVIEWS_DELETE);

  const [reviews, setReviews] = useState<ReviewDto[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!canRead) return;
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
      });
      if (statusFilter) params.set("status", statusFilter);
      const res = await fetch(`/api/admin/reviews?${params.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setReviews(json.data ?? []);
        setTotal(json.meta?.total ?? (json.data?.length ?? 0));
        setTotalPages(json.meta?.totalPages ?? 1);
      }
    } finally {
      setLoading(false);
    }
  }, [canRead, page, limit, statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!canRead) return <AccessDeniedCard permission={PERMISSIONS.REVIEWS_READ} />;

  async function moderate(
    reviewId: string,
    status: "APPROVED" | "REJECTED"
  ) {
    const res = await fetch("/api/admin/reviews", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reviewId, status }),
    });
    if (res.ok) {
      notify(`Review ${status.toLowerCase()}`);
      await load();
    }
  }

  async function handleDelete(r: ReviewDto) {
    const ok = await confirm({
      title: "Delete Review",
      message: `Permanently delete review by "${r.authorName}"?`,
      confirmLabel: "Delete",
    });
    if (!ok) return;
    const res = await fetch(`/api/admin/reviews/${r.id}`, { method: "DELETE" });
    if (res.ok) {
      notify("Review deleted");
      await load();
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {locale === "bn" ? "রিভিউ পরিচালনা" : "Review Management"}
          </h1>
          <p className="text-xs text-slate-500">
            {locale === "bn"
              ? "ক্রেতাদের রিভিউ অনুমোদন, বাতিল বা মুছে ফেলুন"
              : "Approve, reject, or delete customer product reviews"}
          </p>
        </div>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold"
        >
          <option value="">{locale === "bn" ? "সব রিভিউ" : "All Reviews"}</option>
          <option value="PENDING">{tLabel("PENDING")}</option>
          <option value="APPROVED">{locale === "bn" ? "অনুমোদিত" : "Approved"}</option>
          <option value="REJECTED">{locale === "bn" ? "বাতিলকৃত" : "Rejected"}</option>
        </select>
      </div>

      <div className="space-y-3">
        {loading ? (
          <div className="rounded-xl border bg-white p-8 text-center text-sm text-slate-500">
            Loading reviews...
          </div>
        ) : reviews.length === 0 ? (
          <div className="rounded-xl border bg-white p-8 text-center text-sm text-slate-500">
            No reviews found.
          </div>
        ) : (
          reviews.map((r) => (
            <div
              key={r.id}
              className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center"
            >
              <div className="space-y-1 text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-900">
                    {r.authorName}
                  </span>
                  <span className="text-slate-400">on</span>
                  <span className="font-semibold text-[#128C7E]">
                    {r.product.title}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold">
                    {r.status}
                  </span>
                </div>
                <div className="flex items-center gap-0.5">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star
                      key={s}
                      className={`h-3.5 w-3.5 ${
                        s <= r.rating
                          ? "fill-amber-400 text-amber-400"
                          : "text-slate-300"
                      }`}
                    />
                  ))}
                </div>
                <p className="text-slate-700">{r.comment}</p>
              </div>

              <div className="flex items-center gap-1.5">
                {canWrite && (
                  <>
                    <button
                      type="button"
                      onClick={() => void moderate(r.id, "APPROVED")}
                      className="flex items-center gap-1 rounded bg-[#128C7E] px-2.5 py-1.5 text-[11px] font-bold text-white"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>Approve</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void moderate(r.id, "REJECTED")}
                      className="flex items-center gap-1 rounded border px-2.5 py-1.5 text-[11px] font-bold text-slate-700"
                    >
                      <X className="h-3.5 w-3.5" />
                      <span>Reject</span>
                    </button>
                  </>
                )}
                {canDelete && (
                  <button
                    type="button"
                    onClick={() => void handleDelete(r)}
                    className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          ))
        )}

        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <AdminTablePagination
            page={page}
            limit={limit}
            total={total}
            totalPages={totalPages}
            onPageChange={setPage}
            onLimitChange={setLimit}
            itemLabel="reviews"
          />
        </div>
      </div>
    </div>
  );
}
