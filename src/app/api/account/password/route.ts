import { z } from "zod";
import { enforceSameOrigin } from "@/lib/auth/origin";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { requireCustomerAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { handleApiError, ok } from "@/lib/utils/api-response";
import { UnauthorizedError, ValidationError } from "@/lib/utils/errors";

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required"),
    newPassword: z
      .string()
      .min(8, "New password must be at least 8 characters")
      .max(128, "Password cannot exceed 128 characters"),
    confirmPassword: z.string().min(1, "Please confirm your new password"),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "New password and confirmation do not match",
    path: ["confirmPassword"],
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    message: "New password must be different from your current password",
    path: ["newPassword"],
  });

export async function PATCH(request: Request) {
  try {
    enforceSameOrigin(request);
    const auth = await requireCustomerAuth();
    const body = await request.json();
    const parsed = changePasswordSchema.parse(body);

    const user = await prisma.user.findUnique({
      where: { id: auth.userId },
      select: { id: true, passwordHash: true, isActive: true },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedError("Account is unavailable");
    }

    const matches = await verifyPassword(parsed.currentPassword, user.passwordHash);
    if (!matches) {
      throw new ValidationError("Current password is incorrect");
    }

    const nextHash = await hashPassword(parsed.newPassword);
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: nextHash },
    });

    return ok({ updated: true });
  } catch (error) {
    return handleApiError(error);
  }
}
