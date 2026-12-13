import { NextRequest } from "next/server";
import { PaymentStatus } from "@prisma/client";
import { z } from "zod";
import { enforceSameOrigin } from "@/lib/auth/origin";
import { requireAdminPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { prisma } from "@/lib/db/prisma";
import { sendPaymentConfirmationEmail } from "@/lib/email/mailer";
import { handleApiError, ok } from "@/lib/utils/api-response";
import { getClientIp } from "@/lib/utils/rate-limit";
import { parsePagination } from "@/lib/utils/sanitize";
import { recordAuditLog } from "@/services/audit.service";

export async function GET(request: NextRequest) {
  try {
    await requireAdminPermission(PERMISSIONS.PAYMENTS_READ);
    const sp = request.nextUrl.searchParams;
    const { page, limit, skip } = parsePagination(sp, 20, 100);

    const [items, total] = await Promise.all([
      prisma.payment.findMany({
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
        include: {
          order: {
            select: {
              id: true,
              orderNumber: true,
              customerName: true,
              customerPhone: true,
              orderStatus: true,
            },
          },
        },
      }),
      prisma.payment.count(),
    ]);

    return ok(items, 200, {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch (error) {
    return handleApiError(error);
  }
}

const updatePaymentSchema = z.object({
  paymentId: z.string().min(1),
  status: z.enum(["UNPAID", "PENDING", "PAID", "FAILED", "REFUNDED"]),
  providerTrxId: z.string().trim().max(120).optional(),
});

export async function PATCH(request: Request) {
  try {
    enforceSameOrigin(request);
    const admin = await requireAdminPermission(PERMISSIONS.PAYMENTS_WRITE);
    const body = await request.json();
    const parsed = updatePaymentSchema.parse(body);

    const updated = await prisma.$transaction(async (tx) => {
      const payment = await tx.payment.update({
        where: { id: parsed.paymentId },
        data: {
          status: parsed.status as PaymentStatus,
          ...(parsed.providerTrxId
            ? { providerTrxId: parsed.providerTrxId }
            : {}),
          ...(parsed.status === "PAID" ? { verifiedAt: new Date() } : {}),
        },
        include: {
          order: {
            select: {
              orderNumber: true,
              customerName: true,
              customerEmail: true,
            },
          },
        },
      });

      await tx.order.update({
        where: { id: payment.orderId },
        data: { paymentStatus: parsed.status as PaymentStatus },
      });

      return payment;
    });

    if (updated.status === PaymentStatus.PAID) {
      await sendPaymentConfirmationEmail({
        to: updated.order.customerEmail,
        orderNumber: updated.order.orderNumber,
        customerName: updated.order.customerName,
        amount: Number(updated.amount),
        provider: updated.provider,
        providerTrxId: updated.providerTrxId,
      });
    }

    await recordAuditLog({
      actorAdminId: admin.adminId,
      actorEmail: admin.email,
      action: "PAYMENT_STATUS_UPDATED",
      entityType: "Payment",
      entityId: updated.id,
      afterData: { status: updated.status, providerTrxId: updated.providerTrxId },
      ipAddress: getClientIp(request),
    });

    return ok(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
