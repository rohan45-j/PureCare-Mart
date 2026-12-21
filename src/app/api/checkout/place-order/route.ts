import { cookies } from "next/headers";
import { PaymentMethod } from "@prisma/client";
import { enforceSameOrigin } from "@/lib/auth/origin";
import {
  CART_TOKEN_COOKIE,
  getCustomerAuthContext,
} from "@/lib/auth/session";
import { created, handleApiError } from "@/lib/utils/api-response";
import { UnauthorizedError } from "@/lib/utils/errors";
import { enforceRateLimit, getClientIp } from "@/lib/utils/rate-limit";
import { placeOrderSchema } from "@/lib/validators/commerce";
import { getCartDetails } from "@/services/cart.service";
import { placeOrder } from "@/services/order.service";

export async function POST(request: Request) {
  try {
    enforceSameOrigin(request);
    enforceRateLimit(`checkout:${getClientIp(request)}`, 15, 10 * 60 * 1000);

    const customer = await getCustomerAuthContext();
    if (!customer) {
      throw new UnauthorizedError(
        "Please verify your mobile number with OTP before placing an order"
      );
    }
    const guestToken = (await cookies()).get(CART_TOKEN_COOKIE)?.value;
    const body = await request.json();
    const parsed = placeOrderSchema.parse(body);

    let items = parsed.items;
    if (!items || items.length === 0) {
      const cart = await getCartDetails(customer?.customerId);
      items = cart.items
        .filter((i) => i.selected)
        .map((i) => ({ variantId: i.variantId, quantity: i.quantity }));
    }

    const callbackBaseUrl =
      process.env.NEXT_PUBLIC_APP_URL ?? new URL(request.url).origin;

    const result = await placeOrder({
      customerId: customer?.customerId,
      guestToken,
      customerName: parsed.customerName,
      customerPhone: parsed.customerPhone,
      customerEmail: parsed.customerEmail || undefined,
      shippingAddress: parsed.shippingAddress,
      shippingCity: parsed.shippingCity,
      shippingArea: parsed.shippingArea,
      shippingZoneId: parsed.shippingZoneId,
      shippingMethodId: parsed.shippingMethodId,
      paymentMethod: parsed.paymentMethod as PaymentMethod,
      couponCode: parsed.couponCode,
      customerNote: parsed.customerNote,
      idempotencyKey: parsed.idempotencyKey,
      items,
      callbackBaseUrl,
    });

    return created(result);
  } catch (error) {
    return handleApiError(error);
  }
}
