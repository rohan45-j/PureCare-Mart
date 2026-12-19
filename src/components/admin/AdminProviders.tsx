"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useState,
} from "react";
import { AlertTriangle, CheckCircle2, X, AlertCircle } from "lucide-react";

export interface AdminUserSessionDto {
  adminId: string;
  userId: string;
  name: string;
  email: string;
  roleId: string;
  roleSlug: string;
  roleName: string;
  permissions: string[];
}

interface ToastItem {
  id: number;
  type: "success" | "error";
  text: string;
}

interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
}

interface AdminContextValue {
  admin: AdminUserSessionDto;
  hasPermission: (key: string | string[]) => boolean;
  notify: (text: string, type?: "success" | "error") => void;
  confirm: (opts: ConfirmOptions) => Promise<boolean>;
}

const AdminContext = createContext<AdminContextValue | null>(null);

export function AdminProviders({
  admin,
  children,
}: {
  admin: AdminUserSessionDto;
  children: React.ReactNode;
}) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [confirmState, setConfirmState] = useState<{
    opts: ConfirmOptions;
    resolve: (ok: boolean) => void;
  } | null>(null);

  const hasPermission = useCallback(
    (key: string | string[]) => {
      if (admin.roleSlug === "super-admin") return true;
      const keys = Array.isArray(key) ? key : [key];
      return keys.some((k) => admin.permissions.includes(k));
    },
    [admin.permissions, admin.roleSlug]
  );

  const notify = useCallback(
    (text: string, type: "success" | "error" = "success") => {
      const id = Date.now() + Math.random();
      setToasts((prev) => [...prev, { id, type, text }]);
      setTimeout(
        () => {
          setToasts((prev) => prev.filter((t) => t.id !== id));
        },
        type === "error" ? 8000 : 3600
      );
    },
    []
  );

  const confirm = useCallback((opts: ConfirmOptions) => {
    return new Promise<boolean>((resolve) => {
      setConfirmState({ opts, resolve });
    });
  }, []);

  function closeConfirm(result: boolean) {
    if (confirmState) {
      confirmState.resolve(result);
      setConfirmState(null);
    }
  }

  return (
    <AdminContext.Provider value={{ admin, hasPermission, notify, confirm }}>
      {children}

      {/* Admin Toast Notifications */}
      <div className="fixed right-4 top-20 z-[150] flex w-full max-w-md flex-col gap-2.5 pl-4">
        {toasts.map((t) => {
          const errorLines =
            t.type === "error"
              ? t.text
                  .split(" | ")
                  .map((s) => s.trim())
                  .filter(Boolean)
              : [];
          return (
            <div
              key={t.id}
              role={t.type === "error" ? "alert" : "status"}
              className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm shadow-xl ${
                t.type === "error"
                  ? "border-red-300 bg-red-50 text-red-900"
                  : "border-emerald-200 bg-white font-medium text-slate-800"
              }`}
            >
              {t.type === "error" ? (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              ) : (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#128C7E]" />
              )}
              <div className="min-w-0 flex-1">
                {t.type === "error" ? (
                  <>
                    <p className="text-xs font-extrabold uppercase tracking-wide text-red-700">
                      Error / Invalid Input
                    </p>
                    {errorLines.length > 1 ? (
                      <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs font-medium text-red-800">
                        {errorLines.map((line, i) => (
                          <li key={i}>{line}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-0.5 text-xs font-semibold text-red-800">
                        {t.text}
                      </p>
                    )}
                  </>
                ) : (
                  <span>{t.text}</span>
                )}
              </div>
              <button
                type="button"
                onClick={() =>
                  setToasts((prev) => prev.filter((x) => x.id !== t.id))
                }
                aria-label="Dismiss notification"
                className="shrink-0 text-slate-400 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>

      {/* Global Confirmation Dialog */}
      {confirmState && (
        <div className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-start gap-3">
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                  confirmState.opts.danger !== false
                    ? "bg-red-100 text-red-600"
                    : "bg-amber-100 text-amber-600"
                }`}
              >
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {confirmState.opts.title}
                </h3>
                <p className="mt-1 text-sm text-slate-600">
                  {confirmState.opts.message}
                </p>
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => closeConfirm(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => closeConfirm(true)}
                className={`rounded-lg px-4 py-2 text-xs font-bold text-white ${
                  confirmState.opts.danger !== false
                    ? "bg-red-600 hover:bg-red-700"
                    : "bg-[#128C7E] hover:bg-[#0e7367]"
                }`}
              >
                {confirmState.opts.confirmLabel ?? "Confirm"}
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminContext.Provider>
  );
}

export function useAdmin() {
  const ctx = useContext(AdminContext);
  if (!ctx) throw new Error("useAdmin must be used within AdminProviders");
  return ctx;
}
