"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { AccessDeniedCard } from "@/components/admin/AccessDeniedCard";
import {
  AdminTablePagination,
  useClientPagination,
} from "@/components/admin/AdminTablePagination";
import { useAdmin } from "@/components/admin/AdminProviders";
import { useLocale } from "@/components/i18n/LocaleProvider";

interface StaffDto {
  id: string;
  name: string;
  isActive: boolean;
  roleId: string;
  role: { id: string; name: string; slug: string };
  user: { email: string | null; phone: string | null; lastLoginAt: string | null };
}

export default function AdminUsersPage() {
  const { admin: currentAdmin, hasPermission, notify, confirm } = useAdmin();
  const { locale, t } = useLocale();
  const canRead = hasPermission(PERMISSIONS.USERS_READ);
  const canWrite = hasPermission(PERMISSIONS.USERS_WRITE);

  const [users, setUsers] = useState<StaffDto[]>([]);
  const [roles, setRoles] = useState<Array<{ id: string; name: string }>>([]);
  const [loading, setLoading] = useState(true);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [roleId, setRoleId] = useState("");
  const {
    page,
    limit,
    total,
    totalPages,
    paginatedItems: visibleUsers,
    setPage,
    setLimit,
  } = useClientPagination(users, 25);

  const load = useCallback(async () => {
    if (!canRead) return;
    setLoading(true);
    try {
      const [uRes, rRes] = await Promise.all([
        fetch("/api/admin/users", { cache: "no-store" }),
        fetch("/api/admin/roles", { cache: "no-store" }).catch(() => null),
      ]);
      const uJson = await uRes.json();
      if (uRes.ok && uJson.success) setUsers(uJson.data ?? []);
      if (rRes && rRes.ok) {
        const rJson = await rRes.json();
        const list = rJson?.data?.roles ?? [];
        setRoles(list);
        if (!roleId && list[0]) setRoleId(list[0].id);
      }
    } finally {
      setLoading(false);
    }
  }, [canRead, roleId]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!canRead) return <AccessDeniedCard permission={PERMISSIONS.USERS_READ} />;

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, password, roleId, isActive: true }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      notify(json.error?.message || "Failed to create staff user", "error");
      return;
    }
    notify("Staff user created");
    setName("");
    setEmail("");
    setPassword("");
    await load();
  }

  async function toggleActive(u: StaffDto) {
    const next = !u.isActive;
    const ok = await confirm({
      title: next ? "Reactivate Staff Account" : "Suspend Staff Account",
      message: `${next ? "Reactivate" : "Suspend"} ${u.name}? Suspended staff lose admin access immediately.`,
      confirmLabel: next ? "Reactivate" : "Suspend",
      danger: !next,
    });
    if (!ok) return;

    const res = await fetch(`/api/admin/users/${u.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: next }),
    });
    const json = await res.json();
    if (res.ok && json.success) {
      notify("Staff status updated");
      await load();
    } else {
      notify(json.error?.message || "Failed to update staff", "error");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{t("admin.nav.users")}</h1>
        <p className="text-xs text-slate-500">
          {locale === "bn"
            ? "অ্যাডমিন টিম অ্যাকাউন্ট ও নির্ধারিত RBAC রোল পরিচালনা করুন"
            : "Manage administrative team accounts and assigned RBAC roles"}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[340px_1fr]">
        {canWrite && (
          <form
            onSubmit={handleCreate}
            className="h-fit space-y-3 rounded-xl border border-slate-200 bg-white p-5 text-xs"
          >
            <h2 className="text-sm font-bold text-slate-900">Add Staff User</h2>
            <input
              required
              placeholder="Full Name *"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-9 w-full rounded border border-slate-300 px-3"
            />
            <input
              required
              type="email"
              placeholder="Staff Email *"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-9 w-full rounded border border-slate-300 px-3"
            />
            <input
              required
              type="password"
              minLength={10}
              placeholder="Password (min 10 chars) *"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="h-9 w-full rounded border border-slate-300 px-3"
            />
            <select
              required
              value={roleId}
              onChange={(e) => setRoleId(e.target.value)}
              className="h-9 w-full rounded border border-slate-300 px-2"
            >
              {roles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="flex w-full items-center justify-center gap-1 rounded-lg bg-[#F05C4F] py-2 font-bold text-white"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Create Staff Account</span>
            </button>
          </form>
        )}

        <div className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white">
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Loading staff...
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-xs">
              <thead className="border-b bg-slate-50 font-bold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Staff Member</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleUsers.map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-3">
                      <p className="font-bold text-slate-900">{u.name}</p>
                      <p className="text-[11px] text-slate-500">
                        {u.user.email}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded bg-[#E6F4F1] px-2 py-0.5 text-[11px] font-bold text-[#128C7E]">
                        {u.role.name}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 font-bold ${
                          u.isActive
                            ? "bg-emerald-100 text-[#128C7E]"
                            : "bg-red-100 text-red-700"
                        }`}
                      >
                        {u.isActive ? "Active" : "Suspended"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {canWrite && u.id !== currentAdmin.adminId && (
                        <button
                          type="button"
                          onClick={() => void toggleActive(u)}
                          className="rounded border px-2.5 py-1 text-[11px] font-semibold"
                        >
                          {u.isActive ? "Suspend" : "Reactivate"}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
              </table>
            </div>
          )}
          <AdminTablePagination
            page={page}
            limit={limit}
            total={total}
            totalPages={totalPages}
            onPageChange={setPage}
            onLimitChange={setLimit}
            itemLabel="staff users"
          />
        </div>
      </div>
    </div>
  );
}
