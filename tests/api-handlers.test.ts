import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { ForbiddenError, UnauthorizedError } from "@/lib/utils/errors";
import { PERMISSIONS } from "@/lib/constants/permissions";

const mockRequireAdminPermission = vi.fn();
const mockPrisma = {
  $queryRaw: vi.fn(),
  category: { findMany: vi.fn(), create: vi.fn() },
  brand: { findMany: vi.fn(), create: vi.fn() },
  product: { findMany: vi.fn(), count: vi.fn() },
};

vi.mock("@/lib/db/prisma", () => ({ prisma: mockPrisma }));
vi.mock("@/lib/auth/session", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth/session")>();
  return {
    ...actual,
    requireAdminPermission: (...args: unknown[]) =>
      mockRequireAdminPermission(...args),
  };
});
vi.mock("@/services/audit.service", () => ({
  recordAuditLog: vi.fn(),
  createAdminNotification: vi.fn(),
}));

describe("API Route Handlers: Health, Authorization & Admin CRUD", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("GET /api/health checks DB connectivity", async () => {
    mockPrisma.$queryRaw.mockResolvedValueOnce([{ "?column?": 1 }]);
    const { GET } = await import("@/app/api/health/route");
    const res = await GET();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.data.database).toBe("connected");
  });

  it("GET /api/admin/categories blocks unauthenticated requests with 401", async () => {
    mockRequireAdminPermission.mockRejectedValueOnce(new UnauthorizedError());
    const { GET } = await import("@/app/api/admin/categories/route");
    const res = await GET();
    expect(res.status).toBe(401);
  });

  it("POST /api/admin/categories blocks unauthorized role with 403", async () => {
    mockRequireAdminPermission.mockRejectedValueOnce(
      new ForbiddenError("Missing required permission: categories:write")
    );
    const { POST } = await import("@/app/api/admin/categories/route");
    const req = new Request("http://localhost:3000/api/admin/categories", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "Baby Diapers" }),
    });
    const res = await POST(req);
    expect(res.status).toBe(403);
  });

  it("POST /api/admin/categories creates category when authorized", async () => {
    mockRequireAdminPermission.mockResolvedValueOnce({
      adminId: "adm_1",
      email: "admin@example.com",
      roleSlug: "super-admin",
      permissions: new Set([PERMISSIONS.CATEGORIES_WRITE]),
    });
    mockPrisma.category.create.mockResolvedValueOnce({
      id: "cat_1",
      name: "Baby Wipes",
      slug: "baby-wipes",
      isActive: true,
    });

    const { POST } = await import("@/app/api/admin/categories/route");
    const req = new Request("http://localhost:3000/api/admin/categories", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "Baby Wipes", isFeatured: true }),
    });
    const res = await POST(req);
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.data.slug).toBe("baby-wipes");
  });

  it("GET /api/storefront/products returns paginated payload", async () => {
    mockPrisma.product.findMany.mockResolvedValueOnce([
      {
        id: "prod_1",
        title: "Pant Diaper",
        slug: "pant-diaper",
        category: { id: "c1", name: "Baby Diapers", slug: "baby-diapers" },
        brand: null,
        images: [],
        variants: [],
      },
    ]);
    mockPrisma.product.count.mockResolvedValueOnce(1);

    const { GET } = await import("@/app/api/storefront/products/route");
    const req = new NextRequest(
      "http://localhost:3000/api/storefront/products?page=1&limit=10"
    );
    const res = await GET(req);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.meta.total).toBe(1);
    expect(body.data).toHaveLength(1);
  });
});
