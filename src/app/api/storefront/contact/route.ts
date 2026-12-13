import { z } from "zod";
import { enforceSameOrigin } from "@/lib/auth/origin";
import { prisma } from "@/lib/db/prisma";
import { created, handleApiError } from "@/lib/utils/api-response";
import { enforceRateLimit, getClientIp } from "@/lib/utils/rate-limit";
import { createAdminNotification } from "@/services/audit.service";

const contactSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().optional().or(z.literal("")),
  phone: z.string().trim().min(10).max(20),
  subject: z.string().trim().min(3).max(160),
  message: z.string().trim().min(10).max(2000),
});

export async function POST(request: Request) {
  try {
    enforceSameOrigin(request);
    enforceRateLimit(`contact:${getClientIp(request)}`, 8, 15 * 60 * 1000);

    const body = await request.json();
    const parsed = contactSchema.parse(body);

    const inquiry = await prisma.contactInquiry.create({
      data: {
        name: parsed.name,
        email: parsed.email || null,
        phone: parsed.phone,
        subject: parsed.subject,
        message: parsed.message,
      },
    });

    await createAdminNotification({
      type: "CONTACT_INQUIRY",
      title: "New Contact Inquiry",
      message: `${parsed.name}: ${parsed.subject}`,
      targetUrl: "/admin",
    });

    return created({ id: inquiry.id, message: "Your message has been sent." });
  } catch (error) {
    return handleApiError(error);
  }
}
