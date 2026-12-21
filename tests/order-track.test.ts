import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { GET as trackOrderRoute } from "@/app/api/storefront/orders/track/route";

const TEST_ORDER_NUM = "ORD-TEST-TRACK-001";
const TEST_PHONE = "01711002233";

describe("Public Order Tracking API (/api/storefront/orders/track)", () => {
  beforeAll(async () => {
    await prisma.order.deleteMany({ where: { orderNumber: TEST_ORDER_NUM } });
    const customer = await prisma.customer.upsert({
      where: { phone: TEST_PHONE },
      update: { name: "Track Test Customer" },
      create: { name: "Track Test Customer", phone: TEST_PHONE },
    });

    const zone = await prisma.shippingZone.findFirst({
      include: { methods: { take: 1 } },
    });
    const method = zone?.methods[0];
    if (!zone || !method) {
      throw new Error("Expected at least one shippingZone/method in database for order-track test");
    }

    await prisma.order.create({
      data: {
        orderNumber: TEST_ORDER_NUM,
        customerId: customer.id,
        customerName: "Track Test Customer",
        customerPhone: TEST_PHONE,
        shippingAddress: "House 10, Road 5, Mirpur",
        shippingCity: "Dhaka",
        shippingArea: "Mirpur",
        shippingZoneId: zone.id,
        shippingMethodId: method.id,
        shippingZoneName: zone.name,
        shippingMethodName: method.name,
        subtotal: 500,
        productDiscount: 0,
        couponDiscount: 0,
        shippingFee: 80,
        totalAmount: 580,
        paymentMethod: "COD",
        paymentStatus: "UNPAID",
        orderStatus: "SHIPPED",
        trackingNumber: "TRK-BD-998877",
        statusHistory: {
          create: [
            { toStatus: "PENDING", note: "Order placed" },
            { toStatus: "CONFIRMED", note: "Verified over phone" },
            { toStatus: "SHIPPED", note: "Dispatched via courier" },
          ],
        },
      },
    });
  });

  afterAll(async () => {
    await prisma.order.deleteMany({ where: { orderNumber: TEST_ORDER_NUM } });
    await prisma.customer.deleteMany({ where: { phone: TEST_PHONE } });
  });

  it("tracks an order with +88 formatted mobile number and lowercase order number", async () => {
    const req = new NextRequest(
      `http://localhost:3000/api/storefront/orders/track?orderNumber=${TEST_ORDER_NUM.toLowerCase()}&phone=${encodeURIComponent("+8801711002233")}`
    );
    const res = await trackOrderRoute(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.success).toBe(true);
    expect(json.data.orderNumber).toBe(TEST_ORDER_NUM);
    expect(json.data.orderStatus).toBe("SHIPPED");
    expect(json.data.trackingNumber).toBe("TRK-BD-998877");
    expect(json.data.statusHistory.length).toBe(3);
  });

  it("returns 404 when phone number does not match the order", async () => {
    const req = new NextRequest(
      `http://localhost:3000/api/storefront/orders/track?orderNumber=${TEST_ORDER_NUM}&phone=01900000000`
    );
    const res = await trackOrderRoute(req);
    expect(res.status).toBe(404);
  });
});
