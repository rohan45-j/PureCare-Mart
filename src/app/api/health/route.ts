import { prisma } from "@/lib/db/prisma";
import { resolveSmsOtpMode } from "@/lib/sms/otp-provider";
import { handleApiError, ok } from "@/lib/utils/api-response";

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return ok({
      status: "healthy",
      database: "connected",
      authConfigured: Boolean(
        process.env.AUTH_SECRET && process.env.AUTH_SECRET.trim().length >= 16
      ),
      adminAuthConfigured: Boolean(
        process.env.ADMIN_AUTH_SECRET &&
          process.env.ADMIN_AUTH_SECRET.trim().length >= 16
      ),
      smsOtpMode: resolveSmsOtpMode(),
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
