import { SessionScope } from "@prisma/client";
import { enforceSameOrigin } from "@/lib/auth/origin";
import { revokeCurrentSession } from "@/lib/auth/session";
import { handleApiError, ok } from "@/lib/utils/api-response";

export async function POST(request: Request) {
  try {
    enforceSameOrigin(request);
    await revokeCurrentSession(SessionScope.CUSTOMER);
    return ok({ loggedOut: true });
  } catch (error) {
    return handleApiError(error);
  }
}
