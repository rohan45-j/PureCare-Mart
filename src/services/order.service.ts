import crypto from "node:crypto";
import {
  InventoryTransactionType,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
} from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import {
  sendOrderConfirmationEmail,
  sendOrderStatusUpdateEmail,
  sendPaymentConfirmationEmail,
} from "@/lib/email/mailer";
import { getPaymentGateway } from "@/lib/payments/gateway";
import { getEffectivePaymentMode } from "./payment-config.service";
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
} from "@/lib/utils/errors";
import { createAdminNotification } from "./audit.service";
import { evaluateCoupon, toDecimal } from "./coupon.service";
import {
  calculateWeightShippingFee,
  formatWeight,
} from "@/lib/shipping/weight-and-location";

export interface CheckoutQuoteLine {
  variantId: string;
  quantity: number;
}

async function resolveShipping(shippingZoneId: string, shippingMethodId?: string) {
  const zone = await prisma.shippingZone.findUnique({
    where: { id: shippingZoneId },
    include: {
      methods: {
        where: { isActive: true },
        orderBy: [{ isDefault: "desc" }, { sortOrder: "asc" }],
      },
    },
  });

  if (!zone || !zone.isActive) {
    throw new NotFoundError("Selected shipping zone is unavailable");
  }

  const method = shippingMethodId
    ? zone.methods.find((m) => m.id === shippingMethodId)
    : zone.methods[0];

  if (!method) {
    throw new NotFoundError("No active shipping method found for this zone");
  }

  return { zone, method };
}

export async function calculateCheckoutQuote(params: {
  items: CheckoutQuoteLine[];
  shippingZoneId: string;
  shippingMethodId?: string;
  couponCode?: string | null;
  customerId?: string | null;
}) {
  if (!params.items.length) {
    throw new BadRequestError("Cart cannot be empty");
  }

  const variantIds = params.items.map((i) => i.variantId);
  const variants = await prisma.productVariant.findMany({
    where: { id: { in: variantIds }, isActive: true },
    include: {
      inventory: true,
      product: {
        include: {
          images: {
            orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }],
            take: 1,
          },
        },
      },
    },
  });

  const variantMap = new Map(variants.map((v) => [v.id, v]));
  let subtotal = 0;
  let productDiscount = 0;
  let totalWeightGrams = 0;

  const resolvedLines = params.items.map((line) => {
    const variant = variantMap.get(line.variantId);
    if (!variant || !variant.product.isActive) {
      throw new NotFoundError(`Product variant ${line.variantId} unavailable`);
    }

    const available = variant.inventory?.quantityOnHand ?? 0;
    if (available < line.quantity) {
      throw new ConflictError(
        `Insufficient stock for ${variant.product.title} (${variant.title})`
      );
    }

    const reg = Number(variant.regularPrice);
    const sale = Number(variant.salePrice);
    const unitWeightGrams = Math.max(
      0,
      variant.weightGrams ?? variant.product.weightGrams ?? 0
    );
    subtotal += reg * line.quantity;
    productDiscount += Math.max(0, reg - sale) * line.quantity;
    totalWeightGrams += unitWeightGrams * line.quantity;

    return {
      variant,
      quantity: line.quantity,
      unitRegularPrice: reg,
      unitSalePrice: sale,
      unitWeightGrams,
      lineTotal: sale * line.quantity,
    };
  });

  const netMerchandise = subtotal - productDiscount;
  let couponEval: { couponId: string; code: string; discountAmount: number } | null =
    null;

  if (params.couponCode && params.couponCode.trim().length > 0) {
    couponEval = await evaluateCoupon({
      code: params.couponCode,
      subtotal: netMerchandise,
      customerId: params.customerId,
    });
  }

  const { zone, method } = await resolveShipping(
    params.shippingZoneId,
    params.shippingMethodId
  );

  const netAfterCoupon = Math.max(
    0,
    netMerchandise - (couponEval?.discountAmount ?? 0)
  );
  const weightCalc = calculateWeightShippingFee({
    baseFee: Number(method.fee),
    freeShippingMin:
      method.freeShippingMin !== null ? Number(method.freeShippingMin) : null,
    netOrderAmount: netAfterCoupon,
    totalWeightGrams,
    baseWeightGrams: method.baseWeightGrams ?? 1000,
    weightStepGrams: method.weightStepGrams ?? 1000,
    extraWeightFee: Number(method.extraWeightFee ?? 0),
    maxWeightGrams: method.maxWeightGrams ?? null,
  });

  if (weightCalc.exceededMaxWeight && method.maxWeightGrams != null) {
    throw new BadRequestError(
      `Total parcel weight (${formatWeight(totalWeightGrams)}) exceeds maximum allowed weight (${formatWeight(method.maxWeightGrams)}) for ${zone.name}`
    );
  }

  const shippingFee = weightCalc.shippingFee;
  const totalAmount = Math.max(0, netAfterCoupon + shippingFee);

  return {
    lines: resolvedLines,
    zone,
    method,
    coupon: couponEval,
    totals: {
      subtotal: Math.round(subtotal * 100) / 100,
      productDiscount: Math.round(productDiscount * 100) / 100,
      couponDiscount: couponEval?.discountAmount ?? 0,
      baseShippingFee: weightCalc.baseShippingFee,
      weightSurcharge: weightCalc.weightSurcharge,
      shippingFee,
      totalWeightGrams,
      totalAmount: Math.round(totalAmount * 100) / 100,
    },
  };
}

function generateOrderNumber(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const rand = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `ORD-${y}${m}${day}-${rand}`;
}

export async function placeOrder(params: {
  customerId?: string | null;
  guestToken?: string | null;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  shippingAddress: string;
  shippingCity?: string;
  shippingArea?: string | null;
  shippingZoneId: string;
  shippingMethodId?: string;
  paymentMethod: PaymentMethod;
  couponCode?: string | null;
  customerNote?: string | null;
  idempotencyKey?: string;
  items: CheckoutQuoteLine[];
  callbackBaseUrl: string;
}) {
  const quote = await calculateCheckoutQuote({
    items: params.items,
    shippingZoneId: params.shippingZoneId,
    shippingMethodId: params.shippingMethodId,
    couponCode: params.couponCode,
    customerId: params.customerId,
  });

  const idempotencyKey =
    params.idempotencyKey || crypto.randomBytes(16).toString("hex");

  const existingPayment = await prisma.payment.findUnique({
    where: { idempotencyKey },
    include: { order: true },
  });
  if (existingPayment) {
    return {
      order: existingPayment.order,
      paymentAction: null,
    };
  }

  const lowStockAlerts: Array<{ title: string; sku: string; remaining: number }> = [];

  const order = await prisma.$transaction(async (tx) => {
    // 1. Ensure a Customer profile exists for guest or logged-in buyer
    let resolvedCustomerId = params.customerId ?? null;
    if (!resolvedCustomerId) {
      const cust = await tx.customer.upsert({
        where: { phone: params.customerPhone.trim() },
        update: {
          name: params.customerName.trim(),
          ...(params.customerEmail
            ? { email: params.customerEmail.trim().toLowerCase() }
            : {}),
        },
        create: {
          name: params.customerName.trim(),
          phone: params.customerPhone.trim(),
          email: params.customerEmail?.trim().toLowerCase() || null,
        },
      });
      resolvedCustomerId = cust.id;
    } else if (params.customerName.trim()) {
      const existingCust = await tx.customer.findUnique({
        where: { id: resolvedCustomerId },
        select: { name: true, email: true },
      });
      const hasGeneratedOrEmptyName =
        !existingCust?.name?.trim() ||
        /^Customer \d{4}$/.test(existingCust.name.trim());
      if (existingCust && hasGeneratedOrEmptyName) {
        await tx.customer.update({
          where: { id: resolvedCustomerId },
          data: {
            name: params.customerName.trim(),
            ...(!existingCust.email && params.customerEmail?.trim()
              ? { email: params.customerEmail.trim().toLowerCase() }
              : {}),
          },
        });
      }
    }

    // 2. Atomic stock deduction for every ordered line item
    for (const line of quote.lines) {
      const affected = await tx.$executeRaw`
        UPDATE "inventories"
        SET "quantityOnHand" = "quantityOnHand" - ${line.quantity},
            "updatedAt" = NOW()
        WHERE "variantId" = ${line.variant.id}
          AND "quantityOnHand" >= ${line.quantity}
      `;

      if (affected === 0) {
        throw new ConflictError(
          `Insufficient stock while reserving ${line.variant.product.title} (${line.variant.title})`
        );
      }

      const inv = await tx.inventory.findUniqueOrThrow({
        where: { variantId: line.variant.id },
      });

      if (inv.quantityOnHand <= inv.lowStockThreshold) {
        lowStockAlerts.push({
          title: line.variant.product.title,
          sku: line.variant.sku,
          remaining: inv.quantityOnHand,
        });
      }

      await tx.inventoryTransaction.create({
        data: {
          inventoryId: inv.id,
          variantId: line.variant.id,
          type: InventoryTransactionType.SALE_DEDUCTION,
          quantityDelta: -line.quantity,
          balanceAfter: inv.quantityOnHand,
          referenceType: "ORDER",
          note: "Stock deducted on order placement",
        },
      });
    }

    // 3. Atomic coupon usage increment enforcing usageLimit under concurrency
    if (quote.coupon) {
      const couponAffected = await tx.$executeRaw`
        UPDATE "coupons"
        SET "usedCount" = "usedCount" + 1,
            "updatedAt" = NOW()
        WHERE "id" = ${quote.coupon.couponId}
          AND "isActive" = true
          AND ("usageLimit" IS NULL OR "usedCount" < "usageLimit")
      `;

      if (couponAffected === 0) {
        throw new ConflictError("Coupon usage limit has been reached");
      }
    }

    // 4. Create Order + OrderItems + StatusHistory + Payment record
    const createdOrder = await tx.order.create({
      data: {
        orderNumber: generateOrderNumber(),
        customerId: resolvedCustomerId,
        customerName: params.customerName.trim(),
        customerPhone: params.customerPhone.trim(),
        customerEmail: params.customerEmail?.trim().toLowerCase() || null,
        shippingAddress: params.shippingAddress.trim(),
        shippingCity: params.shippingCity?.trim() || "Dhaka",
        shippingArea: params.shippingArea?.trim() || null,
        shippingZoneId: quote.zone.id,
        shippingMethodId: quote.method.id,
        shippingZoneName: quote.zone.name,
        shippingMethodName: quote.method.name,
        couponId: quote.coupon?.couponId ?? null,
        couponCode: quote.coupon?.code ?? null,
        subtotal: toDecimal(quote.totals.subtotal),
        productDiscount: toDecimal(quote.totals.productDiscount),
        couponDiscount: toDecimal(quote.totals.couponDiscount),
        shippingFee: toDecimal(quote.totals.shippingFee),
        totalWeightGrams: quote.totals.totalWeightGrams,
        totalAmount: toDecimal(quote.totals.totalAmount),
        paymentMethod: params.paymentMethod,
        paymentStatus:
          params.paymentMethod === PaymentMethod.COD
            ? PaymentStatus.UNPAID
            : PaymentStatus.PENDING,
        orderStatus: OrderStatus.PENDING,
        customerNote: params.customerNote ?? null,
        items: {
          create: quote.lines.map((l) => ({
            productId: l.variant.productId,
            variantId: l.variant.id,
            productTitle: l.variant.product.title,
            variantLabel: l.variant.title,
            sku: l.variant.sku,
            imageUrl: l.variant.product.images[0]?.url ?? null,
            unitRegularPrice: toDecimal(l.unitRegularPrice),
            unitSalePrice: toDecimal(l.unitSalePrice),
            unitWeightGrams: l.unitWeightGrams,
            quantity: l.quantity,
            lineTotal: toDecimal(l.lineTotal),
          })),
        },
        statusHistory: {
          create: {
            toStatus: OrderStatus.PENDING,
            note: "Order placed",
          },
        },
        payments: {
          create: {
            provider: params.paymentMethod,
            idempotencyKey,
            amount: toDecimal(quote.totals.totalAmount),
            status: PaymentStatus.PENDING,
          },
        },
      },
      include: {
        items: true,
        payments: true,
      },
    });

    // 5. Clear customer's or guest's ordered cart items
    const purchasedVariantIds = quote.lines.map((l) => l.variant.id);
    if (params.customerId) {
      await tx.cartItem.deleteMany({
        where: {
          cart: { customerId: params.customerId },
          variantId: { in: purchasedVariantIds },
        },
      });
    } else if (params.guestToken) {
      await tx.cartItem.deleteMany({
        where: {
          cart: { guestToken: params.guestToken },
          variantId: { in: purchasedVariantIds },
        },
      });
    }

    return createdOrder;
  });

  // Notify admin + email customer asynchronously
  await createAdminNotification({
    type: "NEW_ORDER",
    title: "New Order Received",
    message: `Order ${order.orderNumber} for ৳${quote.totals.totalAmount} by ${order.customerName}`,
    targetUrl: `/admin/orders?q=${order.orderNumber}`,
  });

  for (const alert of lowStockAlerts) {
    await createAdminNotification({
      type: "LOW_STOCK",
      title: "Low Stock Alert",
      message: `${alert.title} (${alert.sku}) dropped to ${alert.remaining} units.`,
      targetUrl: "/admin/inventory?filter=low",
    });
  }

  await sendOrderConfirmationEmail({
    to: order.customerEmail,
    orderNumber: order.orderNumber,
    customerName: order.customerName,
    totalAmount: quote.totals.totalAmount,
    paymentMethod: params.paymentMethod,
  });

  let paymentAction: { redirectUrl?: string; providerPaymentId?: string } | null =
    null;

  if (params.paymentMethod !== PaymentMethod.COD) {
    const mode = await getEffectivePaymentMode();
    const gateway = getPaymentGateway(params.paymentMethod, mode);
    const initiated = await gateway.initiate({
      orderNumber: order.orderNumber,
      amount: quote.totals.totalAmount,
      customerName: order.customerName,
      customerPhone: order.customerPhone,
      customerEmail: order.customerEmail,
      shippingAddress: order.shippingAddress,
      shippingCity: order.shippingCity,
      callbackBaseUrl: params.callbackBaseUrl,
    });

    if (initiated.providerPaymentId && order.payments[0]) {
      await prisma.payment.update({
        where: { id: order.payments[0].id },
        data: { providerPaymentId: initiated.providerPaymentId },
      });
    }

    paymentAction = {
      redirectUrl: initiated.redirectUrl,
      providerPaymentId: initiated.providerPaymentId,
    };
  }

  return { order, paymentAction };
}

const VALID_ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING: [OrderStatus.CONFIRMED, OrderStatus.PROCESSING, OrderStatus.CANCELLED],
  CONFIRMED: [OrderStatus.PROCESSING, OrderStatus.SHIPPED, OrderStatus.CANCELLED],
  PROCESSING: [OrderStatus.SHIPPED, OrderStatus.CANCELLED],
  SHIPPED: [OrderStatus.DELIVERED, OrderStatus.RETURNED],
  DELIVERED: [OrderStatus.RETURNED],
  CANCELLED: [],
  RETURNED: [],
};

export async function transitionOrderStatus(params: {
  orderId: string;
  nextStatus: OrderStatus;
  note?: string;
  trackingNumber?: string;
  actorAdminId: string;
}) {
  const existing = await prisma.order.findUnique({
    where: { id: params.orderId },
    include: { items: true },
  });

  if (!existing) {
    throw new NotFoundError("Order not found");
  }

  if (existing.orderStatus === params.nextStatus) {
    return existing;
  }

  const allowed = VALID_ORDER_TRANSITIONS[existing.orderStatus];
  if (!allowed.includes(params.nextStatus)) {
    throw new BadRequestError(
      `Cannot transition order from ${existing.orderStatus} to ${params.nextStatus}`
    );
  }

  const shouldRestoreStock =
    params.nextStatus === OrderStatus.CANCELLED ||
    params.nextStatus === OrderStatus.RETURNED;

  const updatedOrder = await prisma.$transaction(async (tx) => {
    // Atomically claim the status transition to prevent concurrent double-restoration of stock
    const claimed = await tx.order.updateMany({
      where: {
        id: existing.id,
        orderStatus: existing.orderStatus,
      },
      data: {
        orderStatus: params.nextStatus,
        ...(params.trackingNumber !== undefined
          ? { trackingNumber: params.trackingNumber }
          : {}),
      },
    });

    if (claimed.count === 0) {
      throw new ConflictError(
        "Order status was updated concurrently; please refresh and retry"
      );
    }

    if (shouldRestoreStock) {
      for (const item of existing.items) {
        const inv = await tx.inventory.findUnique({
          where: { variantId: item.variantId },
        });
        if (!inv) continue;

        const updatedInv = await tx.inventory.update({
          where: { id: inv.id },
          data: { quantityOnHand: { increment: item.quantity } },
        });

        await tx.inventoryTransaction.create({
          data: {
            inventoryId: inv.id,
            variantId: item.variantId,
            type: InventoryTransactionType.ORDER_CANCEL_RETURN,
            quantityDelta: item.quantity,
            balanceAfter: updatedInv.quantityOnHand,
            referenceType: "ORDER",
            referenceId: existing.id,
            note: `Stock restored on order ${params.nextStatus}`,
            actorAdminId: params.actorAdminId,
          },
        });
      }
    }

    await tx.orderStatusHistory.create({
      data: {
        orderId: existing.id,
        fromStatus: existing.orderStatus,
        toStatus: params.nextStatus,
        note: params.note ?? `Status updated to ${params.nextStatus}`,
        changedByAdminId: params.actorAdminId,
      },
    });

    return tx.order.findUniqueOrThrow({
      where: { id: existing.id },
      include: {
        items: true,
        statusHistory: { orderBy: { createdAt: "desc" } },
        payments: true,
      },
    });
  });

  await sendOrderStatusUpdateEmail({
    to: updatedOrder.customerEmail,
    orderNumber: updatedOrder.orderNumber,
    customerName: updatedOrder.customerName,
    orderStatus: updatedOrder.orderStatus,
    trackingNumber: updatedOrder.trackingNumber,
    note: params.note,
  });

  return updatedOrder;
}

export async function verifyAndSettleGatewayPayment(params: {
  orderNumber: string;
  provider: PaymentMethod;
  providerPaymentId?: string | null;
  validationId?: string | null;
}) {
  const order = await prisma.order.findUnique({
    where: { orderNumber: params.orderNumber },
    include: { payments: true },
  });

  if (!order) {
    return { ok: false as const, reason: "not_found" };
  }

  const payment = order.payments.find((p) => p.provider === params.provider) ?? order.payments[0];
  if (!payment) {
    return { ok: false as const, reason: "payment_missing" };
  }

  // Prevent duplicate payment processing
  if (payment.status === PaymentStatus.PAID) {
    return { ok: true as const, alreadyPaid: true, orderNumber: order.orderNumber };
  }

  const gateway = getPaymentGateway(params.provider, await getEffectivePaymentMode());
  const verification = await gateway.verify({
    providerPaymentId: params.providerPaymentId ?? payment.providerPaymentId,
    validationId: params.validationId,
    expectedAmount: Number(payment.amount),
  });

  if (!verification.verified) {
    await prisma.payment.update({
      where: { id: payment.id },
      data: { status: PaymentStatus.FAILED },
    });
    return { ok: false as const, reason: "verification_failed" };
  }

  await prisma.$transaction(async (tx) => {
    const freshPayment = await tx.payment.findUniqueOrThrow({
      where: { id: payment.id },
    });
    if (freshPayment.status === PaymentStatus.PAID) return;

    await tx.payment.update({
      where: { id: payment.id },
      data: {
        status: PaymentStatus.PAID,
        providerTrxId: verification.providerTrxId ?? null,
        verifiedAt: new Date(),
      },
    });

    await tx.order.update({
      where: { id: order.id },
      data: { paymentStatus: PaymentStatus.PAID },
    });
  });

  await sendPaymentConfirmationEmail({
    to: order.customerEmail,
    orderNumber: order.orderNumber,
    customerName: order.customerName,
    amount: Number(payment.amount),
    provider: params.provider,
    providerTrxId: verification.providerTrxId,
  });

  return { ok: true as const, alreadyPaid: false, orderNumber: order.orderNumber };
}
