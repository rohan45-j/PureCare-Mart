import { z } from "zod";
import { enforceSameOrigin } from "@/lib/auth/origin";
import { hashPassword } from "@/lib/auth/password";
import { hashSessionToken } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { handleApiError, ok } from "@/lib/utils/api-response";
import { BadRequestError } from "@/lib/utils/errors";
import { enforceRateLimit, getClientIp } from "@/lib/utils/rate-limit";

const resetSchema = z
  .object({
    token: z.string().trim().min(16).optional(),
    email: z.string().trim().email().optional(),
    otp: z
      .string()
      .trim()
      .regex(/^\d{6}$/, "OTP must be 6 digits")
      .optional(),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(128),
  })
  .refine(
    (d) => Boolean(d.token) || Boolean(d.email && d.otp),
    "Reset token or email with 6-digit OTP is required"
  );

const MAX_OTP_ATTEMPTS = 5;

export async function POST(request: Request) {
  try {
    enforceSameOrigin(request);
    enforceRateLimit(`reset:${getClientIp(request)}`, 10, 15 * 60 * 1000);

    const parsed = resetSchema.parse(await request.json());

    let record: {
      id: string;
      userId: string;
      otpHash: string | null;
      attempts: number;
      expiresAt: Date;
      usedAt: Date | null;
    } | null = null;

    if (parsed.token) {
      const tokenHash = hashSessionToken(parsed.token);
      record = await prisma.passwordResetToken.findUnique({
        where: { tokenHash },
      });
      if (!record || record.usedAt || record.expiresAt <= new Date()) {
        throw new BadRequestError("Reset token is invalid or has expired");
      }
    } else if (parsed.email && parsed.otp) {
      const cleanEmail = parsed.email.toLowerCase();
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

      record = await prisma.passwordResetToken.findFirst({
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

      const candidateHash = hashSessionToken(`${cleanEmail}:${parsed.otp}`);
      if (candidateHash !== record.otpHash) {
        await prisma.passwordResetToken.update({
          where: { id: record.id },
          data: { attempts: { increment: 1 } },
        });
        throw new BadRequestError("Incorrect OTP code. Please try again.");
      }
    }

    if (!record) {
      throw new BadRequestError("Invalid or expired password reset request");
    }

    const passwordHash = await hashPassword(parsed.password);
    const targetRecord = record;

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: targetRecord.userId },
        data: { passwordHash },
      });

      await tx.passwordResetToken.update({
        where: { id: targetRecord.id },
        data: { usedAt: new Date() },
      });

      // Revoke active sessions so old tokens cannot persist
      await tx.userSession.updateMany({
        where: { userId: targetRecord.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    });

    return ok({ reset: true });
  } catch (error) {
    return handleApiError(error);
  }
}
