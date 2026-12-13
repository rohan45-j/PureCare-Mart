import { getCustomerAuthContext } from "@/lib/auth/session";
import { handleApiError, ok } from "@/lib/utils/api-response";
import { getCartDetails } from "@/services/cart.service";

export async function GET() {
  try {
    const customer = await getCustomerAuthContext();
    const cart = await getCartDetails(customer?.customerId);
    return ok(cart);
  } catch (error) {
    return handleApiError(error);
  }
}
