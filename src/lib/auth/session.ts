import crypto from "node:crypto";
import { cookies } from "next/headers";
import { SessionScope } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { AppError, ForbiddenError, UnauthorizedError } from "@/lib/utils/errors";
import type { PermissionKey } from "@/lib/constants/permissions";

export const CUSTOMER_SESSION_COOKIE = "customer_session";
export const ADMIN_SESSION_COOKIE = "admin_session";
export const CART_TOKEN_COOKIE = "cart_token";

const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

function getSecret(scope: SessionScope): string {
  const envName =
    scope === SessionScope.ADMIN ? "ADMIN_AUTH_SECRET" : "AUTH_SECRET";
  const secret = (
    scope === SessionScope.ADMIN
      ? process.env.ADMIN_AUTH_SECRET
      : process.env.AUTH_SECRET
  )?.trim();

  if (!secret || secret.length < 16) {
    throw new AppError(
      `Server configuration error: ${envName} (min 16 characters) is missing in environment variables.`,
      500,
      "INTERNAL_ERROR"
    );
  }
  return secret;
}

export function hashSessionToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

function signTokenPayload(rawToken: string, scope: SessionScope): string {
  const hmac = crypto
    .createHmac("sha256", getSecret(scope))
    .update(rawToken)
    .digest("hex");
  return `${rawToken}.${hmac}`;
}

export function verifySignedToken(
  signedCookieValue: string,
  scope: SessionScope
): string | null {
  const parts = signedCookieValue.split(".");
  if (parts.length !== 2) return null;

  const [rawToken, providedSig] = parts;
  if (!rawToken || !providedSig) return null;

  const expectedSig = crypto
    .createHmac("sha256", getSecret(scope))
    .update(rawToken)
    .digest("hex");

  const providedBuf = Buffer.from(providedSig, "hex");
  const expectedBuf = Buffer.from(expectedSig, "hex");

  if (providedBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) return null;

  return rawToken;
}

export async function createSession(params: {
  userId: string;
  scope: SessionScope;
  ipAddress?: string;
  userAgent?: string;
}) {
  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  await prisma.userSession.create({
    data: {
      userId: params.userId,
      tokenHash,
      scope: params.scope,
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
      expiresAt,
    },
  });

  const signedValue = signTokenPayload(rawToken, params.scope);
  return { signedValue, expiresAt };
}

export async function setSessionCookie(
  scope: SessionScope,
  signedValue: string,
  expiresAt: Date
) {
  const cookieStore = await cookies();
  const cookieName =
    scope === SessionScope.ADMIN
      ? ADMIN_SESSION_COOKIE
      : CUSTOMER_SESSION_COOKIE;

  cookieStore.set(cookieName, signedValue, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function revokeCurrentSession(scope: SessionScope) {
  const cookieStore = await cookies();
  const cookieName =
    scope === SessionScope.ADMIN
      ? ADMIN_SESSION_COOKIE
      : CUSTOMER_SESSION_COOKIE;
  const cookieValue = cookieStore.get(cookieName)?.value;

  if (cookieValue) {
    const rawToken = verifySignedToken(cookieValue, scope);
    if (rawToken) {
      await prisma.userSession.updateMany({
        where: { tokenHash: hashSessionToken(rawToken), revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
  }

  cookieStore.delete(cookieName);
}

export interface AdminAuthContext {
  userId: string;
  adminId: string;
  name: string;
  email: string;
  roleId: string;
  roleSlug: string;
  roleName: string;
  permissions: Set<string>;
}

export async function getAdminAuthContext(): Promise<AdminAuthContext | null> {
  const cookieStore = await cookies();
  const cookieValue = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
  if (!cookieValue) return null;

  const rawToken = verifySignedToken(cookieValue, SessionScope.ADMIN);
  if (!rawToken) return null;

  const session = await prisma.userSession.findUnique({
    where: { tokenHash: hashSessionToken(rawToken) },
    include: {
      user: {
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
      },
    },
  });

  if (
    !session ||
    session.scope !== SessionScope.ADMIN ||
    session.revokedAt ||
    session.expiresAt <= new Date() ||
    !session.user.isActive ||
    !session.user.adminProfile ||
    !session.user.adminProfile.isActive
  ) {
    return null;
  }

  const admin = session.user.adminProfile;
  const permissions = new Set(
    admin.role.permissions.map((rp) => rp.permission.key)
  );

  return {
    userId: session.userId,
    adminId: admin.id,
    name: admin.name,
    email: session.user.email ?? "",
    roleId: admin.roleId,
    roleSlug: admin.role.slug,
    roleName: admin.role.name,
    permissions,
  };
}

export async function requireAdminAuth(): Promise<AdminAuthContext> {
  const ctx = await getAdminAuthContext();
  if (!ctx) {
    throw new UnauthorizedError("Admin authentication required");
  }
  return ctx;
}

export async function requireAdminPermission(
  required: PermissionKey | PermissionKey[]
): Promise<AdminAuthContext> {
  const ctx = await requireAdminAuth();
  const list = Array.isArray(required) ? required : [required];

  const isSuperAdmin = ctx.roleSlug === "super-admin";
  if (isSuperAdmin) return ctx;

  const hasPermission = list.some((perm) => ctx.permissions.has(perm));
  if (!hasPermission) {
    throw new ForbiddenError(
      `Missing required permission: ${list.join(" or ")}`
    );
  }

  return ctx;
}

export interface CustomerAuthContext {
  userId: string;
  customerId: string;
  name: string;
  email: string | null;
  phone: string;
}

export async function getCustomerAuthContext(): Promise<CustomerAuthContext | null> {
  let cookieValue: string | undefined;
  try {
    const cookieStore = await cookies();
    cookieValue = cookieStore.get(CUSTOMER_SESSION_COOKIE)?.value;
  } catch {
    return null;
  }
  if (!cookieValue) return null;

  const rawToken = verifySignedToken(cookieValue, SessionScope.CUSTOMER);
  if (!rawToken) return null;

  const session = await prisma.userSession.findUnique({
    where: { tokenHash: hashSessionToken(rawToken) },
    include: {
      user: {
        include: {
          customerProfile: true,
        },
      },
    },
  });

  if (
    !session ||
    session.scope !== SessionScope.CUSTOMER ||
    session.revokedAt ||
    session.expiresAt <= new Date() ||
    !session.user.isActive ||
    !session.user.customerProfile ||
    session.user.customerProfile.status !== "ACTIVE"
  ) {
    return null;
  }

  return {
    userId: session.userId,
    customerId: session.user.customerProfile.id,
    name: session.user.customerProfile.name,
    email: session.user.customerProfile.email,
    phone: session.user.customerProfile.phone,
  };
}

export async function requireCustomerAuth(): Promise<CustomerAuthContext> {
  const ctx = await getCustomerAuthContext();
  if (!ctx) {
    throw new UnauthorizedError("Customer login required");
  }
  return ctx;
}
