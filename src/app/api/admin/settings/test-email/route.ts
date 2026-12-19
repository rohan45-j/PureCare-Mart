import { z } from "zod";
import { enforceSameOrigin } from "@/lib/auth/origin";
import { requireAdminPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { verifyAndSendTestEmail } from "@/lib/email/mailer";
import { handleApiError, ok } from "@/lib/utils/api-response";
import { BadRequestError } from "@/lib/utils/errors";
import { emailConfigSchema } from "@/lib/validators/cms";

const testEmailSchema = z.object({
  toEmail: z.string().trim().email("Enter a valid recipient email to test"),
  emailConfig: emailConfigSchema.partial().optional(),
});

export async function POST(request: Request) {
  try {
    enforceSameOrigin(request);
    await requireAdminPermission(PERMISSIONS.SETTINGS_WRITE);
    const body = await request.json();
    const parsed = testEmailSchema.parse(body);

    const override = parsed.emailConfig
      ? {
          ...parsed.emailConfig,
          smtpPass:
            parsed.emailConfig.smtpPass &&
            parsed.emailConfig.smtpPass.trim().length > 0
              ? parsed.emailConfig.smtpPass
              : undefined,
        }
      : undefined;

    try {
      const result = await verifyAndSendTestEmail(parsed.toEmail, override);
      return ok({
        sent: true,
        provider: result.provider,
        from: result.from,
        to: parsed.toEmail,
      });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Failed to send test email";
      throw new BadRequestError(`SMTP test failed: ${msg}`);
    }
  } catch (error) {
    return handleApiError(error);
  }
}
