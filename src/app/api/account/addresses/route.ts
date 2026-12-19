import { z } from "zod";
import { enforceSameOrigin } from "@/lib/auth/origin";
import { requireCustomerAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { created, handleApiError, ok } from "@/lib/utils/api-response";
import { NotFoundError } from "@/lib/utils/errors";

const addressSchema = z.object({
  label: z.string().trim().min(1).max(40).default("Home"),
  recipientName: z.string().trim().min(2).max(100),
  phone: z.string().trim().min(10).max(20),
  addressLine: z.string().trim().min(5).max(300),
  city: z.string().trim().min(2).max(60).default("Dhaka"),
  area: z.string().trim().max(80).optional().nullable(),
  isDefault: z.boolean().default(true),
});

const addressPatchSchema = z.object({
  id: z.string().min(1),
  label: z.string().trim().min(1).max(40).optional(),
  recipientName: z.string().trim().min(2).max(100).optional(),
  phone: z.string().trim().min(10).max(20).optional(),
  addressLine: z.string().trim().min(5).max(300).optional(),
  city: z.string().trim().min(2).max(60).optional(),
  area: z.string().trim().max(80).optional().nullable(),
  isDefault: z.boolean().optional(),
});

export async function GET() {
  try {
    const auth = await requireCustomerAuth();
    const addresses = await prisma.customerAddress.findMany({
      where: { customerId: auth.customerId },
      orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }, { createdAt: "desc" }],
    });
    return ok(addresses);
  } catch (error) {
    return handleApiError(error);
  }
}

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
          area: parsed.area?.trim() || null,
        },
      });
    });

    return created(address);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    enforceSameOrigin(request);
    const auth = await requireCustomerAuth();
    const body = await request.json();
    const parsed = addressPatchSchema.parse(body);

    const existing = await prisma.customerAddress.findFirst({
      where: { id: parsed.id, customerId: auth.customerId },
    });
    if (!existing) {
      throw new NotFoundError("Address not found");
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (parsed.isDefault) {
        await tx.customerAddress.updateMany({
          where: { customerId: auth.customerId, id: { not: parsed.id } },
          data: { isDefault: false },
        });
      }
      return tx.customerAddress.update({
        where: { id: parsed.id },
        data: {
          ...(parsed.label !== undefined ? { label: parsed.label } : {}),
          ...(parsed.recipientName !== undefined
            ? { recipientName: parsed.recipientName }
            : {}),
          ...(parsed.phone !== undefined ? { phone: parsed.phone } : {}),
          ...(parsed.addressLine !== undefined
            ? { addressLine: parsed.addressLine }
            : {}),
          ...(parsed.city !== undefined ? { city: parsed.city } : {}),
          ...(parsed.area !== undefined
            ? { area: parsed.area?.trim() || null }
            : {}),
          ...(parsed.isDefault !== undefined ? { isDefault: parsed.isDefault } : {}),
        },
      });
    });

    return ok(updated);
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
