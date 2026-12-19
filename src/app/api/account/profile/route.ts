import { z } from "zod";
import { enforceSameOrigin } from "@/lib/auth/origin";
import { requireCustomerAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { handleApiError, ok } from "@/lib/utils/api-response";

export async function GET() {
  try {
    const auth = await requireCustomerAuth();
    const customer = await prisma.customer.findUniqueOrThrow({
      where: { id: auth.customerId },
      include: {
        addresses: {
          orderBy: [
            { isDefault: "desc" },
            { updatedAt: "desc" },
            { createdAt: "desc" },
          ],
        },
      },
    });
    return ok(customer);
  } catch (error) {
    return handleApiError(error);
  }
}

const profilePatchSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().optional().or(z.literal("")),
});

export async function PATCH(request: Request) {
  try {
    enforceSameOrigin(request);
    const auth = await requireCustomerAuth();
    const body = await request.json();
    const parsed = profilePatchSchema.parse(body);

    const updated = await prisma.customer.update({
      where: { id: auth.customerId },
      data: {
        name: parsed.name,
        ...(parsed.email !== undefined
          ? { email: parsed.email ? parsed.email.toLowerCase() : null }
          : {}),
      },
    });

    return ok(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
