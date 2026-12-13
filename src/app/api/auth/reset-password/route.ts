import { z } from "zod";
import { enforceSameOrigin } from "@/lib/auth/origin";
import { hashPassword } from "@/lib/auth/password";
import { hashSessionToken } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { handleApiError, ok } from "@/lib/utils/api-response";
import { BadRequestError } from "@/lib/utils/errors";
import { enforceRateLimit, getClientIp } from "@/lib/utils/rate-limit";

const resetSchema = z.object({
  token: z.string().trim().min(16),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128),
});

export async function POST(request: Request) {
  try {
    enforceSameOrigin(request);
    enforceRateLimit(`reset:${getClientIp(request)}`, 10, 15 * 60 * 1000);

    const parsed = resetSchema.parse(await request.json());
    const tokenHash = hashSessionToken(parsed.token);

    const record = await prisma.passwordResetToken.findUnique({
      where: { tokenHash },
    });

    if (!record || record.usedAt || record.expiresAt <= new Date()) {
      throw new BadRequestError("Reset token is invalid or has expired");
    }

    const passwordHash = await hashPassword(parsed.password);

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: record.userId },
        data: { passwordHash },
      });

      await tx.passwordResetToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      });

      // Revoke active sessions so old tokens cannot persist
      await tx.userSession.updateMany({
        where: { userId: record.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    });

    return ok({ reset: true });
  } catch (error) {
    return handleApiError(error);
  }
}
