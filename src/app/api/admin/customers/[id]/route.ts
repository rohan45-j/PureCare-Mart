import { CustomerStatus, SessionScope } from "@prisma/client";
import { z } from "zod";
import { enforceSameOrigin } from "@/lib/auth/origin";
import { requireAdminPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { prisma } from "@/lib/db/prisma";
import { handleApiError, ok } from "@/lib/utils/api-response";
import { NotFoundError } from "@/lib/utils/errors";
import { getClientIp } from "@/lib/utils/rate-limit";
import { recordAuditLog } from "@/services/audit.service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdminPermission(PERMISSIONS.CUSTOMERS_READ);
    const { id } = await context.params;
    const customer = await prisma.customer.findUnique({
      where: { id },
      include: {
        addresses: true,
        orders: {
          orderBy: { createdAt: "desc" },
          take: 25,
          include: {
            items: {
              include: {
                product: {
                  select: {
                    images: {
                      orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }],
                      take: 1,
                      select: { url: true },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });
    if (!customer) throw new NotFoundError("Customer not found");
    return ok(customer);
  } catch (error) {
    return handleApiError(error);
  }
}

const patchCustomerSchema = z.object({
  status: z.enum(["ACTIVE", "SUSPENDED"]),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    enforceSameOrigin(request);
    const admin = await requireAdminPermission(PERMISSIONS.CUSTOMERS_WRITE);
    const { id } = await context.params;
    const body = await request.json();
    const parsed = patchCustomerSchema.parse(body);

    const existing = await prisma.customer.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError("Customer not found");

    const updated = await prisma.$transaction(async (tx) => {
      if (parsed.status === "SUSPENDED" && existing.userId) {
        await tx.userSession.updateMany({
          where: {
            userId: existing.userId,
            scope: SessionScope.CUSTOMER,
            revokedAt: null,
          },
          data: { revokedAt: new Date() },
        });
      }
      return tx.customer.update({
        where: { id },
        data: { status: parsed.status as CustomerStatus },
      });
    });

    await recordAuditLog({
      actorAdminId: admin.adminId,
      actorEmail: admin.email,
      action: "CUSTOMER_STATUS_UPDATED",
      entityType: "Customer",
      entityId: id,
      beforeData: { status: existing.status },
      afterData: { status: updated.status },
      ipAddress: getClientIp(request),
    });

    return ok(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
