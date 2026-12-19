import { z } from "zod";

export const cartAddItemSchema = z.object({
  variantId: z.string().min(1),
  quantity: z.coerce.number().int().min(1).max(99).default(1),
});

export const cartUpdateItemSchema = z.object({
  quantity: z.coerce.number().int().min(0).max(99).optional(),
  selected: z.boolean().optional(),
});

export const checkoutQuoteSchema = z.object({
  shippingZoneId: z.string().min(1),
  shippingMethodId: z.string().min(1).optional(),
  couponCode: z.string().trim().max(50).optional().nullable(),
  items: z
    .array(
      z.object({
        variantId: z.string().min(1),
        quantity: z.coerce.number().int().min(1).max(99),
      })
    )
    .optional(),
});

export const placeOrderSchema = z.object({
  customerName: z.string().trim().min(2, "Full name is required").max(120),
  customerPhone: z.string().trim().min(10, "Valid phone number is required").max(20),
  customerEmail: z.string().trim().email().optional().or(z.literal("")),
  shippingAddress: z.string().trim().min(5, "Full delivery address is required").max(500),
  shippingCity: z.string().trim().min(2, "City is required").max(80).default("Dhaka"),
  shippingArea: z.string().trim().max(100).optional().nullable(),
  shippingZoneId: z.string().min(1),
  shippingMethodId: z.string().min(1).optional(),
  paymentMethod: z.enum(["COD", "BKASH", "SSLCOMMERZ", "NAGAD"]).default("COD"),
  couponCode: z.string().trim().max(50).optional().nullable(),
  customerNote: z.string().trim().max(500).optional().nullable(),
  idempotencyKey: z.string().trim().min(8).max(120).optional(),
  items: z
    .array(
      z.object({
        variantId: z.string().min(1),
        quantity: z.coerce.number().int().min(1).max(99),
      })
    )
    .optional(),
});

export const updateOrderStatusSchema = z.object({
  orderStatus: z.enum([
    "PENDING",
    "CONFIRMED",
    "PROCESSING",
    "SHIPPED",
    "DELIVERED",
    "CANCELLED",
    "RETURNED",
  ]),
  note: z.string().trim().max(500).optional(),
  trackingNumber: z.string().trim().max(120).optional(),
});

export const couponInputSchema = z.object({
  code: z
    .string()
    .trim()
    .min(3)
    .max(40)
    .transform((s) => s.toUpperCase()),
  description: z.string().trim().max(300).optional().nullable(),
  discountType: z.enum(["PERCENTAGE", "FIXED"]),
  discountValue: z.coerce.number().positive(),
  minOrderAmount: z.coerce.number().min(0).optional().nullable(),
  maxDiscountAmount: z.coerce.number().positive().optional().nullable(),
  usageLimit: z.coerce.number().int().positive().optional().nullable(),
  perCustomerLimit: z.coerce.number().int().positive().optional().nullable(),
  startsAt: z.string().datetime().optional().nullable(),
  endsAt: z.string().datetime().optional().nullable(),
  isActive: z.boolean().optional().default(true),
});

export const shippingZoneInputSchema = z.object({
  name: z.string().trim().min(2).max(100),
  code: z.string().trim().min(2).max(60).transform((s) => s.toUpperCase()),
  isDefault: z.boolean().optional().default(false),
  isActive: z.boolean().optional().default(true),
  sortOrder: z.coerce.number().int().min(0).optional().default(0),
});

export const shippingMethodInputSchema = z.object({
  shippingZoneId: z.string().min(1),
  name: z.string().trim().min(2).max(100),
  code: z.string().trim().min(2).max(60).transform((s) => s.toUpperCase()),
  fee: z.coerce.number().min(0),
  baseWeightGrams: z.coerce.number().int().min(0).max(500000).optional().default(1000),
  weightStepGrams: z.coerce.number().int().min(1).max(500000).optional().default(1000),
  extraWeightFee: z.coerce.number().min(0).optional().default(0),
  maxWeightGrams: z.coerce.number().int().positive().max(1000000).optional().nullable(),
  freeShippingMin: z.coerce.number().positive().optional().nullable(),
  estimatedDays: z.string().trim().max(80).optional().nullable(),
  isDefault: z.boolean().optional().default(false),
  isActive: z.boolean().optional().default(true),
  sortOrder: z.coerce.number().int().min(0).optional().default(0),
});
