import { getCustomerAuthContext } from "@/lib/auth/session";
import { handleApiError, ok } from "@/lib/utils/api-response";

export async function GET() {
  try {
    const customer = await getCustomerAuthContext();
    return ok({ customer });
  } catch (error) {
    return handleApiError(error);
  }
}
