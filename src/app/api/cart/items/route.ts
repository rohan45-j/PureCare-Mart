import { enforceSameOrigin } from "@/lib/auth/origin";
import { getCustomerAuthContext } from "@/lib/auth/session";
import { created, handleApiError } from "@/lib/utils/api-response";
import { cartAddItemSchema } from "@/lib/validators/commerce";
import { addCartItem } from "@/services/cart.service";

export async function POST(request: Request) {
  try {
    enforceSameOrigin(request);
    const customer = await getCustomerAuthContext();
    const body = await request.json();
    const parsed = cartAddItemSchema.parse(body);

    const cart = await addCartItem({
      customerId: customer?.customerId,
      variantId: parsed.variantId,
      quantity: parsed.quantity,
    });

    return created(cart);
  } catch (error) {
    return handleApiError(error);
  }
}
