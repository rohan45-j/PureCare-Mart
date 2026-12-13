import { describe, it, expect, vi, beforeEach } from "vitest";
import { OrderStatus } from "@prisma/client";
import { enforceSameOrigin } from "@/lib/auth/origin";
import { enforceRateLimit } from "@/lib/utils/rate-limit";
import { bannerInputSchema, safeHrefSchema } from "@/lib/validators/cms";

const mockFindOrder = vi.fn();
const mockUpdateMany = vi.fn();

vi.mock("@/lib/db/prisma", () => ({
  prisma: {
    order: { findUnique: (...a: unknown[]) => mockFindOrder(...a) },
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        order: {
          updateMany: (...a: unknown[]) => mockUpdateMany(...a),
        },
      }),
  },
}));

describe("Security & Concurrency Audit Suite", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("blocks cross-site Fetch Metadata and cross-origin Referer CSRF vectors", () => {
    const fetchMetaReq = new Request("http://localhost:3000/api/cart/items", {
      method: "POST",
      headers: {
        host: "localhost:3000",
        "sec-fetch-site": "cross-site",
      },
    });
    expect(() => enforceSameOrigin(fetchMetaReq)).toThrow(
      "Cross-site request blocked"
    );

    const refererReq = new Request("http://localhost:3000/api/admin/settings", {
      method: "PATCH",
      headers: {
        host: "localhost:3000",
        referer: "https://attacker.example/csrf.html",
      },
    });
    expect(() => enforceSameOrigin(refererReq)).toThrow(
      "Cross-origin request blocked"
    );
  });

  it("rejects javascript:, data:, and protocol-relative // URLs in menus and banners", () => {
    expect(safeHrefSchema.safeParse("javascript:alert(1)").success).toBe(false);
    expect(safeHrefSchema.safeParse("data:text/html,<script>").success).toBe(false);
    expect(safeHrefSchema.safeParse("//evil.example/phish").success).toBe(false);
    expect(safeHrefSchema.safeParse("/products?tag=flash").success).toBe(true);
    expect(safeHrefSchema.safeParse("https://example.com/offer").success).toBe(
      true
    );

    const badBanner = bannerInputSchema.safeParse({
      title: "Test Banner",
      desktopImageUrl: "https://cdn.example.com/b.webp",
      targetUrl: "javascript:void(0)",
    });
    expect(badBanner.success).toBe(false);
  });

  it("enforces sliding-window rate limits with 429 RateLimitError", () => {
    const key = `audit-rl-${Date.now()}`;
    enforceRateLimit(key, 2, 60_000);
    enforceRateLimit(key, 2, 60_000);
    expect(() => enforceRateLimit(key, 2, 60_000)).toThrow(
      "Too many requests"
    );
  });

  it("prevents concurrent double stock restoration during simultaneous order cancellations", async () => {
    mockFindOrder.mockResolvedValueOnce({
      id: "ord_1",
      orderNumber: "ORD-123",
      orderStatus: OrderStatus.PENDING,
      items: [{ variantId: "var_1", quantity: 2 }],
    });
    // Simulate concurrent request already transitioned orderStatus
    mockUpdateMany.mockResolvedValueOnce({ count: 0 });

    const { transitionOrderStatus } = await import("@/services/order.service");

    await expect(
      transitionOrderStatus({
        orderId: "ord_1",
        nextStatus: OrderStatus.CANCELLED,
        actorAdminId: "adm_1",
      })
    ).rejects.toThrow("updated concurrently");
  });
});
