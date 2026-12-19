import { z } from "zod";
import { enforceSameOrigin } from "@/lib/auth/origin";
import { hashSessionToken } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { handleApiError, ok } from "@/lib/utils/api-response";
import { BadRequestError } from "@/lib/utils/errors";
import { enforceRateLimit, getClientIp } from "@/lib/utils/rate-limit";

const verifyOtpSchema = z.object({
  email: z.string().trim().email("Valid email is required"),
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Please enter the 6-digit OTP code"),
});

const MAX_OTP_ATTEMPTS = 5;

export async function POST(request: Request) {
  try {
    enforceSameOrigin(request);
    enforceRateLimit(`verify-otp:${getClientIp(request)}`, 10, 15 * 60 * 1000);

    const { email, otp } = verifyOtpSchema.parse(await request.json());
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

    if (!user || !user.isActive || !user.customerProfile) {
      throw new BadRequestError("OTP is invalid or has expired");
    }

    const record = await prisma.passwordResetToken.findFirst({
      where: {
        userId: user.id,
        usedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: "desc" },
    });

    if (!record || !record.otpHash || record.attempts >= MAX_OTP_ATTEMPTS) {
      throw new BadRequestError(
        "OTP is invalid, expired, or exceeded max attempts. Please request a new code."
      );
    }

    const candidateHash = hashSessionToken(`${cleanEmail}:${otp}`);
    if (candidateHash !== record.otpHash) {
      await prisma.passwordResetToken.update({
        where: { id: record.id },
        data: { attempts: { increment: 1 } },
      });
      throw new BadRequestError("Incorrect OTP code. Please try again.");
    }

    return ok({ verified: true });
  } catch (error) {
    return handleApiError(error);
  }
}
