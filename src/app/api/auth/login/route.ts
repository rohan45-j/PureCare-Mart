import { SessionScope } from "@prisma/client";
import { enforceSameOrigin } from "@/lib/auth/origin";
import { setSessionCookie } from "@/lib/auth/session";
import { handleApiError, ok } from "@/lib/utils/api-response";
import { enforceRateLimit, getClientIp } from "@/lib/utils/rate-limit";
import { customerLoginSchema } from "@/lib/validators/auth";
import { loginCustomer } from "@/services/auth.service";
import { mergeGuestCartToCustomer } from "@/services/cart.service";

export async function POST(request: Request) {
  try {
    enforceSameOrigin(request);
    enforceRateLimit(`cust-login:${getClientIp(request)}`, 20, 15 * 60 * 1000);

    const body = await request.json();
    const parsed = customerLoginSchema.parse(body);

    const result = await loginCustomer({
      identifier: parsed.identifier,
      password: parsed.password,
      ipAddress: getClientIp(request),
      userAgent: request.headers.get("user-agent") ?? undefined,
    });

    await setSessionCookie(
      SessionScope.CUSTOMER,
      result.session.signedValue,
      result.session.expiresAt
    );

    await mergeGuestCartToCustomer(result.customer.id);

    return ok({ customer: result.customer });
  } catch (error) {
    return handleApiError(error);
  }
}
