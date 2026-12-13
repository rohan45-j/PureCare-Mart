import "dotenv/config";
import { describe, it, expect } from "vitest";
import { OrderStatus, PaymentMethod, PrismaClient } from "@prisma/client";
import { placeOrder, transitionOrderStatus } from "@/services/order.service";
import { registerCustomer } from "@/services/auth.service";

const hasDatabaseUrl = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDatabaseUrl)(
  "Live PostgreSQL End-to-End Purchase-to-Admin Workflow",
  () => {
    it("executes customer registration, order placement, stock deduction, admin fulfillment, and cancellation stock return", async () => {
      const prisma = new PrismaClient();
      const suffix = Date.now();
      let createdCustomerUserId: string | null = null;
      let createdOrderId: string | null = null;

      try {
        await prisma.$queryRaw`SELECT 1`;
        const variant = await prisma.productVariant.findFirst({
          where: { isActive: true },
          include: { inventory: true },
        });
        const zone = await prisma.shippingZone.findFirst({
          where: { isActive: true },
          include: { methods: { where: { isActive: true } } },
        });
        const admin = await prisma.adminUser.findFirst();

        expect(variant).toBeTruthy();
        expect(zone).toBeTruthy();
        if (!variant || !zone || !variant.inventory) return;

        const initialStock = variant.inventory.quantityOnHand;
        expect(initialStock).toBeGreaterThanOrEqual(2);

        const reg = await registerCustomer({
          name: "E2E Buyer",
          phone: `019${String(suffix).slice(-8)}`,
          email: `e2e-${suffix}@example.com`,
          password: "BuyerPassword123!",
        });
        createdCustomerUserId = reg.customer.userId;

        const placed = await placeOrder({
          customerId: reg.customer.id,
          customerName: reg.customer.name,
          customerPhone: reg.customer.phone,
          customerEmail: reg.customer.email ?? undefined,
          shippingAddress: "House 10, Road 5, Dhanmondi",
          shippingCity: "Dhaka",
          shippingArea: "Dhanmondi",
          shippingZoneId: zone.id,
          shippingMethodId: zone.methods[0]?.id,
          paymentMethod: PaymentMethod.COD,
          items: [{ variantId: variant.id, quantity: 2 }],
          callbackBaseUrl: "http://localhost:3000",
        });

        createdOrderId = placed.order.id;
        expect(placed.order.orderNumber).toMatch(/^ORD-/);

        const afterOrderInv = await prisma.inventory.findUniqueOrThrow({
          where: { variantId: variant.id },
        });
        expect(afterOrderInv.quantityOnHand).toBe(initialStock - 2);

        if (admin) {
          const confirmed = await transitionOrderStatus({
            orderId: placed.order.id,
            nextStatus: OrderStatus.CONFIRMED,
            actorAdminId: admin.id,
          });
          expect(confirmed.orderStatus).toBe(OrderStatus.CONFIRMED);

          const cancelled = await transitionOrderStatus({
            orderId: placed.order.id,
            nextStatus: OrderStatus.CANCELLED,
            note: "E2E cleanup cancellation",
            actorAdminId: admin.id,
          });
          expect(cancelled.orderStatus).toBe(OrderStatus.CANCELLED);

          const restoredInv = await prisma.inventory.findUniqueOrThrow({
            where: { variantId: variant.id },
          });
          expect(restoredInv.quantityOnHand).toBe(initialStock);
        }
      } finally {
        if (createdOrderId) {
          await prisma.order.delete({ where: { id: createdOrderId } }).catch(() => {});
        }
        if (createdCustomerUserId) {
          await prisma.user
            .delete({ where: { id: createdCustomerUserId } })
            .catch(() => {});
        }
        await prisma.$disconnect();
      }
    });
  }
);
