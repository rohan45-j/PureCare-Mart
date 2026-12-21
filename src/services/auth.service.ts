import crypto from "node:crypto";
import { SessionScope } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { createSession } from "@/lib/auth/session";
import { normalizeBdPhone } from "@/lib/sms/otp-provider";
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
  UnauthorizedError,
} from "@/lib/utils/errors";
import { slugify } from "@/lib/utils/sanitize";

export async function registerCustomer(params: {
  name: string;
  phone: string;
  email?: string;
  password: string;
  ipAddress?: string;
  userAgent?: string;
}) {
  const cleanEmail = params.email?.trim().toLowerCase() || null;
  const cleanPhone = params.phone.trim();

  const existingUser = await prisma.user.findFirst({
    where: {
      OR: [
        { phone: cleanPhone },
        ...(cleanEmail ? [{ email: cleanEmail }] : []),
      ],
    },
  });

  if (existingUser) {
    throw new ConflictError(
      "An account with this phone number or email already exists"
    );
  }

  const passwordHash = await hashPassword(params.password);

  const created = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        phone: cleanPhone,
        email: cleanEmail,
        passwordHash,
        isActive: true,
        lastLoginAt: new Date(),
      },
    });

    const customer = await tx.customer.upsert({
      where: { phone: cleanPhone },
      update: {
        userId: user.id,
        name: params.name.trim(),
        ...(cleanEmail ? { email: cleanEmail } : {}),
      },
      create: {
        userId: user.id,
        name: params.name.trim(),
        phone: cleanPhone,
        email: cleanEmail,
      },
    });

    return { user, customer };
  });

  const session = await createSession({
    userId: created.user.id,
    scope: SessionScope.CUSTOMER,
    ipAddress: params.ipAddress,
    userAgent: params.userAgent,
  });

  return {
    customer: {
      id: created.customer.id,
      userId: created.user.id,
      name: created.customer.name,
      phone: created.customer.phone,
      email: created.customer.email,
    },
    session,
  };
}

export async function loginCustomer(params: {
  identifier: string;
  password: string;
  ipAddress?: string;
  userAgent?: string;
}) {
  const identifier = params.identifier.trim();
  const isEmail = identifier.includes("@");

  const user = await prisma.user.findFirst({
    where: isEmail
      ? { email: identifier.toLowerCase() }
      : { phone: identifier },
    include: { customerProfile: true },
  });

  if (!user || !user.isActive || !user.customerProfile) {
    throw new UnauthorizedError("Invalid credentials");
  }

  if (user.customerProfile.status !== "ACTIVE") {
    throw new UnauthorizedError("Your account has been suspended");
  }

  const valid = await verifyPassword(params.password, user.passwordHash);
  if (!valid) {
    throw new UnauthorizedError("Invalid credentials");
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  });

  const session = await createSession({
    userId: user.id,
    scope: SessionScope.CUSTOMER,
    ipAddress: params.ipAddress,
    userAgent: params.userAgent,
  });

  return {
    customer: {
      id: user.customerProfile.id,
      userId: user.id,
      name: user.customerProfile.name,
      phone: user.customerProfile.phone,
      email: user.customerProfile.email,
    },
    session,
  };
}

/**
 * Unified passwordless phone OTP authentication:
 * - Logs in an existing customer matching the verified phone number.
 * - Links an existing guest customer record (created during guest checkout) to a User account.
 * - Auto-registers a brand-new User + Customer account if the phone number has never been seen before.
 */
export async function loginOrRegisterWithPhoneOtp(params: {
  phone: string;
  ipAddress?: string;
  userAgent?: string;
}) {
  const cleanPhone = normalizeBdPhone(params.phone);
  const altIntlPhone = `+88${cleanPhone}`;

  const existingUser = await prisma.user.findFirst({
    where: {
      OR: [
        { phone: cleanPhone },
        { phone: altIntlPhone },
        { customerProfile: { phone: cleanPhone } },
        { customerProfile: { phone: altIntlPhone } },
      ],
    },
    include: { customerProfile: true },
  });

  if (existingUser && existingUser.customerProfile) {
    if (!existingUser.isActive || existingUser.customerProfile.status !== "ACTIVE") {
      throw new UnauthorizedError("Your account has been suspended");
    }

    await prisma.user.update({
      where: { id: existingUser.id },
      data: { lastLoginAt: new Date() },
    });

    const session = await createSession({
      userId: existingUser.id,
      scope: SessionScope.CUSTOMER,
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
    });

    return {
      customer: {
        id: existingUser.customerProfile.id,
        userId: existingUser.id,
        name: existingUser.customerProfile.name,
        phone: existingUser.customerProfile.phone,
        email: existingUser.customerProfile.email,
      },
      session,
      isNewAccount: false,
    };
  }

  // Create new User + link existing guest Customer (if any) or auto-create Customer
  const randomPasswordHash = await hashPassword(
    crypto.randomBytes(24).toString("hex")
  );

  const account = await prisma.$transaction(async (tx) => {
    const existingGuestCustomer = await tx.customer.findFirst({
      where: { OR: [{ phone: cleanPhone }, { phone: altIntlPhone }] },
    });

    if (existingGuestCustomer && existingGuestCustomer.status !== "ACTIVE") {
      throw new UnauthorizedError("Your account has been suspended");
    }

    const user =
      existingUser ??
      (await tx.user.create({
        data: {
          phone: cleanPhone,
          email: existingGuestCustomer?.email ?? null,
          passwordHash: randomPasswordHash,
          isActive: true,
          lastLoginAt: new Date(),
        },
      }));

    if (existingUser) {
      await tx.user.update({
        where: { id: user.id },
        data: { lastLoginAt: new Date(), phone: user.phone ?? cleanPhone },
      });
    }

    const customer = existingGuestCustomer
      ? await tx.customer.update({
          where: { id: existingGuestCustomer.id },
          data: { userId: user.id },
        })
      : await tx.customer.create({
          data: {
            userId: user.id,
            name: "",
            phone: cleanPhone,
            email: null,
          },
        });

    return { user, customer, isNewAccount: !existingGuestCustomer };
  });

  const session = await createSession({
    userId: account.user.id,
    scope: SessionScope.CUSTOMER,
    ipAddress: params.ipAddress,
    userAgent: params.userAgent,
  });

  return {
    customer: {
      id: account.customer.id,
      userId: account.user.id,
      name: account.customer.name,
      phone: account.customer.phone,
      email: account.customer.email,
    },
    session,
    isNewAccount: account.isNewAccount,
  };
}

export async function loginAdmin(params: {
  email: string;
  password: string;
  ipAddress?: string;
  userAgent?: string;
}) {
  const cleanEmail = params.email.trim().toLowerCase();

  const user = await prisma.user.findUnique({
    where: { email: cleanEmail },
    include: {
      adminProfile: {
        include: {
          role: {
            include: {
              permissions: {
                include: { permission: true },
              },
            },
          },
        },
      },
    },
  });

  if (
    !user ||
    !user.isActive ||
    !user.adminProfile ||
    !user.adminProfile.isActive
  ) {
    throw new UnauthorizedError("Invalid admin credentials");
  }

  const valid = await verifyPassword(params.password, user.passwordHash);
  if (!valid) {
    throw new UnauthorizedError("Invalid admin credentials");
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  });

  const session = await createSession({
    userId: user.id,
    scope: SessionScope.ADMIN,
    ipAddress: params.ipAddress,
    userAgent: params.userAgent,
  });

  const admin = user.adminProfile;
  return {
    admin: {
      id: admin.id,
      userId: user.id,
      name: admin.name,
      email: user.email ?? cleanEmail,
      role: {
        id: admin.role.id,
        name: admin.role.name,
        slug: admin.role.slug,
      },
      permissions: admin.role.permissions.map((rp) => rp.permission.key),
    },
    session,
  };
}

export async function createStaffUser(params: {
  name: string;
  email: string;
  phone?: string;
  password: string;
  roleId: string;
  isActive: boolean;
}) {
  const cleanEmail = params.email.trim().toLowerCase();
  const cleanPhone = params.phone?.trim() || null;

  const role = await prisma.role.findUnique({ where: { id: params.roleId } });
  if (!role) {
    throw new NotFoundError("Assigned role does not exist");
  }

  const passwordHash = await hashPassword(params.password);

  return prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email: cleanEmail,
        phone: cleanPhone,
        passwordHash,
        isActive: params.isActive,
      },
    });

    const adminUser = await tx.adminUser.create({
      data: {
        userId: user.id,
        name: params.name.trim(),
        roleId: role.id,
        isActive: params.isActive,
      },
      include: {
        role: true,
        user: { select: { id: true, email: true, phone: true, isActive: true, lastLoginAt: true } },
      },
    });

    return adminUser;
  });
}

export async function updateStaffUser(
  adminId: string,
  params: {
    name?: string;
    roleId?: string;
    isActive?: boolean;
    password?: string;
  }
) {
  const existing = await prisma.adminUser.findUnique({
    where: { id: adminId },
    include: { user: true },
  });
  if (!existing) throw new NotFoundError("Admin user not found");

  if (params.roleId) {
    const role = await prisma.role.findUnique({ where: { id: params.roleId } });
    if (!role) throw new NotFoundError("Target role not found");
  }

  const newHash = params.password ? await hashPassword(params.password) : undefined;

  return prisma.$transaction(async (tx) => {
    if (params.isActive !== undefined || newHash) {
      await tx.user.update({
        where: { id: existing.userId },
        data: {
          ...(params.isActive !== undefined ? { isActive: params.isActive } : {}),
          ...(newHash ? { passwordHash: newHash } : {}),
        },
      });
    }

    if (params.isActive === false) {
      // Immediately revoke active admin sessions on suspension
      await tx.userSession.updateMany({
        where: {
          userId: existing.userId,
          scope: SessionScope.ADMIN,
          revokedAt: null,
        },
        data: { revokedAt: new Date() },
      });
    }

    return tx.adminUser.update({
      where: { id: adminId },
      data: {
        ...(params.name ? { name: params.name.trim() } : {}),
        ...(params.roleId ? { roleId: params.roleId } : {}),
        ...(params.isActive !== undefined ? { isActive: params.isActive } : {}),
      },
      include: {
        role: true,
        user: { select: { id: true, email: true, phone: true, isActive: true, lastLoginAt: true } },
      },
    });
  });
}

export async function upsertRole(params: {
  roleId?: string;
  name: string;
  slug?: string;
  description?: string | null;
  permissionKeys: string[];
}) {
  const slug = slugify(params.slug || params.name);
  if (!slug) throw new BadRequestError("Valid role slug is required");

  const permissions = await prisma.permission.findMany({
    where: { key: { in: params.permissionKeys } },
  });

  if (params.roleId) {
    const existing = await prisma.role.findUnique({ where: { id: params.roleId } });
    if (!existing) throw new NotFoundError("Role not found");

    return prisma.$transaction(async (tx) => {
      await tx.rolePermission.deleteMany({ where: { roleId: existing.id } });
      return tx.role.update({
        where: { id: existing.id },
        data: {
          name: params.name.trim(),
          ...(existing.isSystem ? {} : { slug }),
          description: params.description ?? null,
          permissions: {
            create: permissions.map((p) => ({ permissionId: p.id })),
          },
        },
        include: { permissions: { include: { permission: true } } },
      });
    });
  }

  return prisma.role.create({
    data: {
      name: params.name.trim(),
      slug,
      description: params.description ?? null,
      permissions: {
        create: permissions.map((p) => ({ permissionId: p.id })),
      },
    },
    include: { permissions: { include: { permission: true } } },
  });
}
