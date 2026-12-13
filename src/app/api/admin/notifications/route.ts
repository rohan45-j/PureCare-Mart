import { NextRequest } from "next/server";
import { z } from "zod";
import { enforceSameOrigin } from "@/lib/auth/origin";
import { requireAdminAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { handleApiError, ok } from "@/lib/utils/api-response";

export async function GET() {
  try {
    await requireAdminAuth();
    const [items, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        orderBy: { createdAt: "desc" },
        take: 25,
      }),
      prisma.notification.count({ where: { isRead: false } }),
    ]);

    return ok({ items, unreadCount });
  } catch (error) {
    return handleApiError(error);
  }
}

const markReadSchema = z.object({
  id: z.string().optional(),
  markAll: z.boolean().optional(),
});

export async function PATCH(request: NextRequest) {
  try {
    enforceSameOrigin(request);
    await requireAdminAuth();
    const body = await request.json();
    const parsed = markReadSchema.parse(body);

    if (parsed.markAll) {
      await prisma.notification.updateMany({
        where: { isRead: false },
        data: { isRead: true },
      });
    } else if (parsed.id) {
      await prisma.notification.update({
        where: { id: parsed.id },
        data: { isRead: true },
      });
    }

    return ok({ updated: true });
  } catch (error) {
    return handleApiError(error);
  }
}
