import { SessionScope } from "@prisma/client";
import { enforceSameOrigin } from "@/lib/auth/origin";
import { setSessionCookie } from "@/lib/auth/session";
import { created, handleApiError } from "@/lib/utils/api-response";
import { enforceRateLimit, getClientIp } from "@/lib/utils/rate-limit";
import { customerRegisterSchema } from "@/lib/validators/auth";
import { registerCustomer } from "@/services/auth.service";
import { mergeGuestCartToCustomer } from "@/services/cart.service";

export async function POST(request: Request) {
  try {
    enforceSameOrigin(request);
    enforceRateLimit(`cust-reg:${getClientIp(request)}`, 10, 15 * 60 * 1000);

    const body = await request.json();
    const parsed = customerRegisterSchema.parse(body);

    const result = await registerCustomer({
      name: parsed.name,
      phone: parsed.phone,
      email: parsed.email || undefined,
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

    return created({ customer: result.customer });
  } catch (error) {
    return handleApiError(error);
  }
}
