import crypto from "node:crypto";
import { z } from "zod";
import { enforceSameOrigin } from "@/lib/auth/origin";
import { hashSessionToken } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { sendPasswordResetEmail } from "@/lib/email/mailer";
import { handleApiError, ok } from "@/lib/utils/api-response";
import { enforceRateLimit, getClientIp } from "@/lib/utils/rate-limit";

const forgotSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address"),
});

export async function POST(request: Request) {
  try {
    enforceSameOrigin(request);
    enforceRateLimit(`forgot:${getClientIp(request)}`, 5, 15 * 60 * 1000);

    const { email } = forgotSchema.parse(await request.json());
    const cleanEmail = email.toLowerCase();

    const user = await prisma.user.findUnique({
      where: { email: cleanEmail },
      include: { customerProfile: true },
    });

    // Always return generic success message to prevent email enumeration
    if (user && user.isActive && user.customerProfile) {
      const rawToken = crypto.randomBytes(32).toString("hex");
      const tokenHash = hashSessionToken(rawToken);
      const expiresAt = new Date(Date.now() + 1000 * 60 * 30);

      await prisma.passwordResetToken.create({
        data: {
          userId: user.id,
          tokenHash,
          expiresAt,
        },
      });

      const baseUrl =
        process.env.NEXT_PUBLIC_APP_URL ?? new URL(request.url).origin;
      await sendPasswordResetEmail({
        to: cleanEmail,
        resetUrl: `${baseUrl}/reset-password?token=${rawToken}`,
      });
    }

    return ok({
      message:
        "If an account exists with this email, a password reset link has been sent.",
    });
  } catch (error) {
    return handleApiError(error);
  }
}
