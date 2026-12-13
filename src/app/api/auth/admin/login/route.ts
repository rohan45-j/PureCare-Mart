import { SessionScope } from "@prisma/client";
import { enforceSameOrigin } from "@/lib/auth/origin";
import { setSessionCookie } from "@/lib/auth/session";
import { handleApiError, ok } from "@/lib/utils/api-response";
import { enforceRateLimit, getClientIp } from "@/lib/utils/rate-limit";
import { adminLoginSchema } from "@/lib/validators/auth";
import { loginAdmin } from "@/services/auth.service";

export async function POST(request: Request) {
  try {
    enforceSameOrigin(request);
    enforceRateLimit(`admin-login:${getClientIp(request)}`, 10, 15 * 60 * 1000);

    const body = await request.json();
    const parsed = adminLoginSchema.parse(body);

    const result = await loginAdmin({
      email: parsed.email,
      password: parsed.password,
      ipAddress: getClientIp(request),
      userAgent: request.headers.get("user-agent") ?? undefined,
    });

    await setSessionCookie(
      SessionScope.ADMIN,
      result.session.signedValue,
      result.session.expiresAt
    );

    return ok({ admin: result.admin });
  } catch (error) {
    return handleApiError(error);
  }
}
