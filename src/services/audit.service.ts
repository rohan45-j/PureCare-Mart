import { NotificationType, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

export async function recordAuditLog(params: {
  actorAdminId?: string | null;
  actorEmail?: string | null;
  action: string;
  entityType: string;
  entityId: string;
  beforeData?: unknown;
  afterData?: unknown;
  ipAddress?: string | null;
}) {
  try {
    await prisma.auditLog.create({
      data: {
        actorAdminId: params.actorAdminId ?? null,
        actorEmail: params.actorEmail ?? null,
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId,
        beforeData:
          params.beforeData !== undefined
            ? (params.beforeData as Prisma.InputJsonValue)
            : Prisma.JsonNull,
        afterData:
          params.afterData !== undefined
            ? (params.afterData as Prisma.InputJsonValue)
            : Prisma.JsonNull,
        ipAddress: params.ipAddress ?? null,
      },
    });
  } catch (error) {
    // Audit logging should not mask primary business errors, but must log server-side
    console.error("[AUDIT_LOG_ERROR]", error);
  }
}

export async function createAdminNotification(params: {
  type: NotificationType;
  title: string;
  message: string;
  targetUrl?: string;
  recipientRoleId?: string | null;
}) {
  try {
    await prisma.notification.create({
      data: {
        type: params.type,
        title: params.title,
        message: params.message,
        targetUrl: params.targetUrl ?? null,
        recipientRoleId: params.recipientRoleId ?? null,
      },
    });
  } catch (error) {
    console.error("[NOTIFICATION_ERROR]", error);
  }
}
