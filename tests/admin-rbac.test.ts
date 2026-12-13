import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { ForbiddenError } from "@/lib/utils/errors";

const mockGetAdminAuthContext = vi.fn();

vi.mock("@/lib/db/prisma", () => ({
  prisma: {
    storeSetting: {
      findUnique: vi.fn(),
      upsert: vi.fn().mockResolvedValue({ id: "default", storeName: "PureCare Mart" }),
    },
    homepageSection: {
      findMany: vi.fn().mockResolvedValue([]),
    },
    auditLog: {
      create: vi.fn(),
    },
  },
}));

vi.mock("@/lib/auth/session", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth/session")>();
  return {
    ...actual,
    getAdminAuthContext: () => mockGetAdminAuthContext(),
    requireAdminAuth: async () => {
      const ctx = await mockGetAdminAuthContext();
      if (!ctx) throw new Error("Unauthorized");
      return ctx;
    },
    requireAdminPermission: async (required: string | string[]) => {
      const ctx = await mockGetAdminAuthContext();
      if (!ctx) throw new Error("Unauthorized");
      if (ctx.roleSlug === "super-admin") return ctx;
      const list = Array.isArray(required) ? required : [required];
      if (!list.some((p) => ctx.permissions.has(p))) {
        throw new ForbiddenError(`Missing required permission: ${list.join(" or ")}`);
      }
      return ctx;
    },
  };
});

describe("Admin RBAC Enforcement across Modules", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("blocks Order Manager from modifying Store Settings (403)", async () => {
    mockGetAdminAuthContext.mockResolvedValueOnce({
      adminId: "adm_ord",
      email: "orders@example.com",
      roleSlug: "order-manager",
      permissions: new Set([PERMISSIONS.ORDERS_READ, PERMISSIONS.ORDERS_WRITE]),
    });

    const { PATCH } = await import("@/app/api/admin/settings/route");
    const req = new Request("http://localhost:3000/api/admin/settings", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ storeName: "Hijacked Name" }),
    });
    const res = await PATCH(req);
    expect(res.status).toBe(403);
  });

  it("allows Super Admin to update Store Settings (200)", async () => {
    mockGetAdminAuthContext.mockResolvedValueOnce({
      adminId: "adm_super",
      email: "super@example.com",
      roleSlug: "super-admin",
      permissions: new Set([]),
    });

    const { PATCH } = await import("@/app/api/admin/settings/route");
    const req = new Request("http://localhost:3000/api/admin/settings", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ storeName: "PureCare Mart" }),
    });
    const res = await PATCH(req);
    expect(res.status).toBe(200);
  });

  it("blocks Support Staff from creating Homepage Sections (403)", async () => {
    mockGetAdminAuthContext.mockResolvedValueOnce({
      adminId: "adm_sup",
      email: "support@example.com",
      roleSlug: "support-staff",
      permissions: new Set([PERMISSIONS.CMS_READ, PERMISSIONS.ORDERS_READ]),
    });

    const { POST } = await import("@/app/api/admin/homepage-sections/route");
    const req = new NextRequest("http://localhost:3000/api/admin/homepage-sections", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ title: "Flash Deals" }),
    });
    const res = await POST(req);
    expect(res.status).toBe(403);
  });
});
