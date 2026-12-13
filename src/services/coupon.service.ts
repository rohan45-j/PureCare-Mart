import { DiscountType, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { BadRequestError } from "@/lib/utils/errors";

export interface CouponEvaluationResult {
  couponId: string;
  code: string;
  discountAmount: number;
}

export async function evaluateCoupon(params: {
  code: string;
  subtotal: number;
  customerId?: string | null;
}): Promise<CouponEvaluationResult> {
  const normalizedCode = params.code.trim().toUpperCase();
  const coupon = await prisma.coupon.findUnique({
    where: { code: normalizedCode },
  });

  if (!coupon || !coupon.isActive) {
    throw new BadRequestError("Coupon code is invalid or inactive");
  }

  const now = new Date();
  if (coupon.startsAt && coupon.startsAt > now) {
    throw new BadRequestError("This coupon is not active yet");
  }
  if (coupon.endsAt && coupon.endsAt < now) {
    throw new BadRequestError("This coupon has expired");
  }
  if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) {
    throw new BadRequestError("Coupon usage limit has been reached");
  }

  if (coupon.minOrderAmount && params.subtotal < Number(coupon.minOrderAmount)) {
    throw new BadRequestError(
      `Minimum order amount of ৳${Number(coupon.minOrderAmount)} is required for this coupon`
    );
  }

  if (coupon.perCustomerLimit && params.customerId) {
    const customerUsage = await prisma.order.count({
      where: {
        customerId: params.customerId,
        couponId: coupon.id,
        orderStatus: { not: "CANCELLED" },
      },
    });
    if (customerUsage >= coupon.perCustomerLimit) {
      throw new BadRequestError(
        "You have reached the usage limit for this coupon"
      );
    }
  }

  let discount =
    coupon.discountType === DiscountType.PERCENTAGE
      ? (params.subtotal * Number(coupon.discountValue)) / 100
      : Number(coupon.discountValue);

  if (
    coupon.discountType === DiscountType.PERCENTAGE &&
    coupon.maxDiscountAmount !== null
  ) {
    discount = Math.min(discount, Number(coupon.maxDiscountAmount));
  }

  discount = Math.min(discount, params.subtotal);
  discount = Math.round(discount * 100) / 100;

  return {
    couponId: coupon.id,
    code: coupon.code,
    discountAmount: discount,
  };
}

export function toDecimal(value: number): Prisma.Decimal {
  return new Prisma.Decimal(value.toFixed(2));
}
