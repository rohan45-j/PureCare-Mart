"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Edit2, Plus, Trash2 } from "lucide-react";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { AccessDeniedCard } from "@/components/admin/AccessDeniedCard";
import { useAdmin } from "@/components/admin/AdminProviders";
import { useLocale } from "@/components/i18n/LocaleProvider";

interface PermissionDto {
  id: string;
  key: string;
  module: string;
  action: string;
  description: string | null;
}

interface RoleDto {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  isSystem: boolean;
  permissions: Array<{ permission: PermissionDto }>;
  _count: { adminUsers: number };
}

export default function AdminRolesPage() {
  const { hasPermission, notify, confirm } = useAdmin();
  const { locale, t } = useLocale();
  const canRead = hasPermission(PERMISSIONS.ROLES_READ);
  const canWrite = hasPermission(PERMISSIONS.ROLES_WRITE);

  const [roles, setRoles] = useState<RoleDto[]>([]);
  const [permissions, setPermissions] = useState<PermissionDto[]>([]);
  const [loading, setLoading] = useState(true);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);

  const load = useCallback(async () => {
    if (!canRead) return;
    setLoading(true);
    try {
      const res = await fetch("/api/admin/roles", { cache: "no-store" });
      const json = await res.json();
      if (res.ok && json.success) {
        setRoles(json.data.roles ?? []);
        setPermissions(json.data.permissions ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [canRead]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!canRead) return <AccessDeniedCard permission={PERMISSIONS.ROLES_READ} />;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch(
      editingId ? `/api/admin/roles/${editingId}` : "/api/admin/roles",
      {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          description: description || null,
          permissionKeys: selectedKeys,
        }),
      }
    );
    const json = await res.json();
    if (!res.ok || !json.success) {
      notify(json.error?.message || "Failed to save role", "error");
      return;
    }
    notify(editingId ? "Role permissions updated" : "Role created");
    setEditingId(null);
    setName("");
    setDescription("");
    setSelectedKeys([]);
    await load();
  }

  async function handleDelete(r: RoleDto) {
    const ok = await confirm({
      title: "Delete Role",
      message: `Delete custom role "${r.name}"?`,
      confirmLabel: "Delete",
    });
    if (!ok) return;
    const res = await fetch(`/api/admin/roles/${r.id}`, { method: "DELETE" });
    const json = await res.json();
    if (res.ok && json.success) {
      notify("Role deleted");
      await load();
    } else {
      notify(json.error?.message || "Cannot delete role", "error");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          {t("admin.nav.roles")}
        </h1>
        <p className="text-xs text-slate-500">
          {locale === "bn"
            ? "সুপার অ্যাডমিন, অ্যাডমিন, ম্যানেজার ও সাপোর্ট স্টাফের জন্য মডিউলভিত্তিক পারমিশন নির্ধারণ করুন"
            : "Assign granular module permissions for Super Admin, Admin, Manager, Product Manager, Order Manager, and Support Staff"}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[440px_1fr]">
        {canWrite && (
          <form
            onSubmit={handleSubmit}
            className="h-fit space-y-3 rounded-xl border border-slate-200 bg-white p-5 text-xs"
          >
            <h2 className="text-sm font-bold text-slate-900">
              {editingId ? "Edit Role & Permissions" : "Create Custom Role"}
            </h2>
            <input
              required
              placeholder="Role Name *"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-9 w-full rounded border border-slate-300 px-3"
            />
            <input
              placeholder="Description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="h-9 w-full rounded border border-slate-300 px-3"
            />
            <div className="max-h-72 space-y-1.5 overflow-y-auto rounded-lg border border-slate-200 p-3">
              <p className="mb-1 font-bold text-slate-700">
                Granular Permissions ({selectedKeys.length} selected)
              </p>
              {permissions.map((perm) => (
                <label
                  key={perm.id}
                  className="flex items-center justify-between gap-2 rounded px-2 py-1 hover:bg-slate-50"
                >
                  <span>
                    <code className="font-bold text-[#128C7E]">{perm.key}</code>
                    <span className="ml-2 text-slate-500">
                      {perm.description}
                    </span>
                  </span>
                  <input
                    type="checkbox"
                    checked={selectedKeys.includes(perm.key)}
                    onChange={(e) =>
                      setSelectedKeys((prev) =>
                        e.target.checked
                          ? [...prev, perm.key]
                          : prev.filter((k) => k !== perm.key)
                      )
                    }
                  />
                </label>
              ))}
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-[#128C7E] py-2 font-bold text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{editingId ? "Save Role" : "Create Role"}</span>
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(null);
                    setName("");
                    setDescription("");
                    setSelectedKeys([]);
                  }}
                  className="rounded-lg border px-3 py-2 font-semibold"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        )}

        <div className="space-y-3">
          {loading ? (
            <div className="rounded-xl border bg-white p-8 text-center text-sm text-slate-500">
              Loading roles...
            </div>
          ) : (
            roles.map((r) => (
              <div
                key={r.id}
                className="rounded-xl border border-slate-200 bg-white p-4 text-xs"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      {r.name}{" "}
                      <span className="ml-1 text-[11px] font-normal text-slate-400">
                        ({r._count.adminUsers} staff)
                      </span>
                    </h3>
                    <p className="text-slate-500">{r.description}</p>
                  </div>
                  <div className="flex gap-1.5">
                    {canWrite && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(r.id);
                          setName(r.name);
                          setDescription(r.description ?? "");
                          setSelectedKeys(
                            r.permissions.map((p) => p.permission.key)
                          );
                        }}
                        className="rounded p-1.5 text-slate-600 hover:bg-slate-100"
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>
                    )}
                    {canWrite && !r.isSystem && (
                      <button
                        type="button"
                        onClick={() => void handleDelete(r)}
                        className="rounded p-1.5 text-slate-600 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {r.permissions.slice(0, 12).map((p) => (
                    <span
                      key={p.permission.key}
                      className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700"
                    >
                      {p.permission.key}
                    </span>
                  ))}
                  {r.permissions.length > 12 && (
                    <span className="text-[10px] font-bold text-[#128C7E]">
                      +{r.permissions.length - 12} more
                    </span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
