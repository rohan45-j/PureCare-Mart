import { describe, it, expect, vi, beforeEach } from "vitest";
import { PaymentMethod, PaymentStatus } from "@prisma/client";
import { getPaymentGateway } from "@/lib/payments/gateway";

const mockFindOrder = vi.fn();
const mockUpdatePayment = vi.fn();
const mockTransaction = vi.fn();

vi.mock("@/lib/db/prisma", () => ({
  prisma: {
    order: { findUnique: (...a: unknown[]) => mockFindOrder(...a) },
    payment: { update: (...a: unknown[]) => mockUpdatePayment(...a) },
    $transaction: (...a: unknown[]) => mockTransaction(...a),
  },
}));

describe("Payment Provider Abstraction & Duplicate Prevention", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.BKASH_APP_KEY;
    delete process.env.SSLCOMMERZ_STORE_ID;
    delete process.env.NAGAD_MERCHANT_ID;
  });

  it("never simulates real gateway payments when sandbox/live credentials are missing", async () => {
    await expect(
      getPaymentGateway(PaymentMethod.BKASH).initiate({
        orderNumber: "ORD-1",
        amount: 500,
        customerName: "Test",
        customerPhone: "01700000000",
        shippingAddress: "Dhaka",
        shippingCity: "Dhaka",
        callbackBaseUrl: "http://localhost:3000",
      })
    ).rejects.toThrow("credentials are not configured");

    await expect(
      getPaymentGateway(PaymentMethod.SSLCOMMERZ).initiate({
        orderNumber: "ORD-2",
        amount: 500,
        customerName: "Test",
        customerPhone: "01700000000",
        shippingAddress: "Dhaka",
        shippingCity: "Dhaka",
        callbackBaseUrl: "http://localhost:3000",
      })
    ).rejects.toThrow("credentials are not configured");

    await expect(
      getPaymentGateway(PaymentMethod.NAGAD).initiate({
        orderNumber: "ORD-3",
        amount: 500,
        customerName: "Test",
        customerPhone: "01700000000",
        shippingAddress: "Dhaka",
        shippingCity: "Dhaka",
        callbackBaseUrl: "http://localhost:3000",
      })
    ).rejects.toThrow("credentials are not configured");
  });

  it("prevents duplicate payment settlement when already PAID", async () => {
    mockFindOrder.mockResolvedValueOnce({
      id: "ord_1",
      orderNumber: "ORD-20261209-ABCD",
      customerName: "Test Buyer",
      customerEmail: "buyer@example.com",
      payments: [
        {
          id: "pay_1",
          provider: PaymentMethod.BKASH,
          status: PaymentStatus.PAID,
          amount: "1740.00",
        },
      ],
    });

    const { verifyAndSettleGatewayPayment } = await import(
      "@/services/order.service"
    );

    const res = await verifyAndSettleGatewayPayment({
      orderNumber: "ORD-20261209-ABCD",
      provider: PaymentMethod.BKASH,
      providerPaymentId: "PAY123",
    });

    expect(res).toEqual({
      ok: true,
      alreadyPaid: true,
      orderNumber: "ORD-20261209-ABCD",
    });
    expect(mockTransaction).not.toHaveBeenCalled();
  });
});
