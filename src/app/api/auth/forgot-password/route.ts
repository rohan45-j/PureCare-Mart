import crypto from "node:crypto";
import { z } from "zod";
import { enforceSameOrigin } from "@/lib/auth/origin";
import { hashSessionToken } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { sendPasswordResetEmail } from "@/lib/email/mailer";
import { handleApiError, ok } from "@/lib/utils/api-response";
import { BadRequestError } from "@/lib/utils/errors";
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

    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { email: cleanEmail },
          { customerProfile: { email: cleanEmail } },
        ],
      },
      include: { customerProfile: true },
    });

    // Always return generic success message if account doesn't exist to prevent enumeration
    if (user && user.isActive && user.customerProfile) {
      const otp = String(crypto.randomInt(100000, 1000000));
      const rawToken = crypto.randomBytes(32).toString("hex");
      const tokenHash = hashSessionToken(rawToken);
      const otpHash = hashSessionToken(`${cleanEmail}:${otp}`);
      const expiresAt = new Date(Date.now() + 1000 * 60 * 15);

      await prisma.$transaction(async (tx) => {
        await tx.passwordResetToken.updateMany({
          where: { userId: user.id, usedAt: null },
          data: { usedAt: new Date() },
        });
        await tx.passwordResetToken.create({
          data: {
            userId: user.id,
            tokenHash,
            otpHash,
            expiresAt,
          },
        });
      });

      const baseUrl =
        process.env.NEXT_PUBLIC_APP_URL ?? new URL(request.url).origin;

      try {
        await sendPasswordResetEmail({
          to: cleanEmail,
          otp,
          resetUrl: `${baseUrl}/reset-password?token=${rawToken}`,
        });
      } catch (mailErr) {
        console.error("[FORGOT_PASSWORD_MAIL_ERROR]", mailErr);
        throw new BadRequestError(
          "Unable to send OTP email right now. Please verify SMTP settings in Admin or contact support."
        );
      }
    }

    return ok({
      message:
        "If an account exists with this email, a 6-digit OTP has been sent to your inbox.",
    });
  } catch (error) {
    return handleApiError(error);
  }
}
