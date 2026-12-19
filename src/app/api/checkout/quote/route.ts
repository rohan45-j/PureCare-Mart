import { getCustomerAuthContext } from "@/lib/auth/session";
import { handleApiError, ok } from "@/lib/utils/api-response";
import { checkoutQuoteSchema } from "@/lib/validators/commerce";
import { getCartDetails } from "@/services/cart.service";
import { calculateCheckoutQuote } from "@/services/order.service";

export async function POST(request: Request) {
  try {
    const customer = await getCustomerAuthContext();
    const body = await request.json();
    const parsed = checkoutQuoteSchema.parse(body);

    let items = parsed.items;
    if (!items || items.length === 0) {
      const cart = await getCartDetails(customer?.customerId);
      items = cart.items
        .filter((i) => i.selected)
        .map((i) => ({ variantId: i.variantId, quantity: i.quantity }));
    }

    const quote = await calculateCheckoutQuote({
      items,
      shippingZoneId: parsed.shippingZoneId,
      shippingMethodId: parsed.shippingMethodId,
      couponCode: parsed.couponCode,
      customerId: customer?.customerId,
    });

    return ok({
      totals: quote.totals,
      coupon: quote.coupon,
      shippingZone: {
        id: quote.zone.id,
        name: quote.zone.name,
        code: quote.zone.code,
      },
      shippingMethod: {
        id: quote.method.id,
        name: quote.method.name,
        estimatedDays: quote.method.estimatedDays,
        baseFee: Number(quote.method.fee),
        baseWeightGrams: quote.method.baseWeightGrams,
        weightStepGrams: quote.method.weightStepGrams,
        extraWeightFee: Number(quote.method.extraWeightFee),
        maxWeightGrams: quote.method.maxWeightGrams,
        freeShippingMin:
          quote.method.freeShippingMin !== null
            ? Number(quote.method.freeShippingMin)
            : null,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
