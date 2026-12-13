import { z } from "zod";
import { enforceSameOrigin } from "@/lib/auth/origin";
import { prisma } from "@/lib/db/prisma";
import { created, handleApiError } from "@/lib/utils/api-response";
import { enforceRateLimit, getClientIp } from "@/lib/utils/rate-limit";

const newsletterSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address"),
});

export async function POST(request: Request) {
  try {
    enforceSameOrigin(request);
    enforceRateLimit(`newsletter:${getClientIp(request)}`, 10, 15 * 60 * 1000);

    const body = await request.json();
    const { email } = newsletterSchema.parse(body);
    const normalized = email.toLowerCase();

    const sub = await prisma.newsletterSubscriber.upsert({
      where: { email: normalized },
      update: { isActive: true },
      create: { email: normalized },
    });

    return created({ email: sub.email, subscribed: true });
  } catch (error) {
    return handleApiError(error);
  }
}
