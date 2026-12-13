import { z } from "zod";
import { enforceSameOrigin } from "@/lib/auth/origin";
import { requireCustomerAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { created, handleApiError, ok } from "@/lib/utils/api-response";

const addressSchema = z.object({
  label: z.string().trim().min(1).max(40).default("Home"),
  recipientName: z.string().trim().min(2).max(100),
  phone: z.string().trim().min(10).max(20),
  addressLine: z.string().trim().min(5).max(300),
  city: z.string().trim().min(2).max(60).default("Dhaka"),
  area: z.string().trim().max(80).optional().nullable(),
  isDefault: z.boolean().default(false),
});

export async function POST(request: Request) {
  try {
    enforceSameOrigin(request);
    const auth = await requireCustomerAuth();
    const body = await request.json();
    const parsed = addressSchema.parse(body);

    const address = await prisma.$transaction(async (tx) => {
      if (parsed.isDefault) {
        await tx.customerAddress.updateMany({
          where: { customerId: auth.customerId },
          data: { isDefault: false },
        });
      }
      return tx.customerAddress.create({
        data: {
          customerId: auth.customerId,
          ...parsed,
        },
      });
    });

    return created(address);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    enforceSameOrigin(request);
    const auth = await requireCustomerAuth();
    const { id } = z.object({ id: z.string().min(1) }).parse(await request.json());

    await prisma.customerAddress.deleteMany({
      where: { id, customerId: auth.customerId },
    });

    return ok({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
