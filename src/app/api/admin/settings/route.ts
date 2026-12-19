import { Prisma } from "@prisma/client";
import { enforceSameOrigin } from "@/lib/auth/origin";
import { requireAdminPermission } from "@/lib/auth/session";
import { CACHE_TAGS, invalidateStorefrontCache } from "@/lib/cache/storefront-cache";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { prisma } from "@/lib/db/prisma";
import { handleApiError, ok } from "@/lib/utils/api-response";
import { getClientIp } from "@/lib/utils/rate-limit";
import { storeSettingUpdateSchema } from "@/lib/validators/cms";
import { recordAuditLog } from "@/services/audit.service";

function sanitizeSettingsForAdminResponse<
  T extends { emailConfig?: unknown },
>(settings: T) {
  const ec =
    settings.emailConfig && typeof settings.emailConfig === "object"
      ? (settings.emailConfig as Record<string, unknown>)
      : null;

  return {
    ...settings,
    emailConfig: ec
      ? {
          ...ec,
          smtpPass: "",
          hasSmtpPassword: Boolean(
            typeof ec.smtpPass === "string" && ec.smtpPass.length > 0
          ),
        }
      : null,
  };
}

export async function GET() {
  try {
    await requireAdminPermission(PERMISSIONS.SETTINGS_READ);
    const settings = await prisma.storeSetting.upsert({
      where: { id: "default" },
      update: {},
      create: { id: "default" },
    });
    return ok(sanitizeSettingsForAdminResponse(settings));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    enforceSameOrigin(request);
    const admin = await requireAdminPermission(PERMISSIONS.SETTINGS_WRITE);
    const body = await request.json();
    const parsed = storeSettingUpdateSchema.parse(body);

    const existing = await prisma.storeSetting.findUnique({
      where: { id: "default" },
    });

    const existingEmailConfig =
      existing?.emailConfig && typeof existing.emailConfig === "object"
        ? (existing.emailConfig as Record<string, unknown>)
        : {};

    const nextEmailConfig =
      parsed.emailConfig === null
        ? Prisma.JsonNull
        : parsed.emailConfig !== undefined
          ? ({
              ...existingEmailConfig,
              ...parsed.emailConfig,
              smtpPass:
                parsed.emailConfig.smtpPass &&
                parsed.emailConfig.smtpPass.trim().length > 0
                  ? parsed.emailConfig.smtpPass
                  : typeof existingEmailConfig.smtpPass === "string"
                    ? existingEmailConfig.smtpPass
                    : "",
            } as Prisma.InputJsonValue)
          : undefined;

    const existingHomepageConfig =
      existing?.homepageConfig && typeof existing.homepageConfig === "object"
        ? (existing.homepageConfig as Record<string, unknown>)
        : {};

    const nextHomepageConfig =
      parsed.homepageConfig === null
        ? Prisma.JsonNull
        : parsed.homepageConfig !== undefined || parsed.cardTheme !== undefined
          ? ({
              ...existingHomepageConfig,
              ...(parsed.homepageConfig ?? {}),
              ...(parsed.cardTheme !== undefined
                ? { cardTheme: parsed.cardTheme }
                : {}),
            } as Prisma.InputJsonValue)
          : undefined;

    const updated = await prisma.storeSetting.upsert({
      where: { id: "default" },
      update: {
        ...(parsed.storeName !== undefined ? { storeName: parsed.storeName } : {}),
        ...(parsed.tagline !== undefined ? { tagline: parsed.tagline } : {}),
        ...(parsed.logoUrl !== undefined
          ? { logoUrl: parsed.logoUrl || null }
          : {}),
        ...(parsed.faviconUrl !== undefined
          ? { faviconUrl: parsed.faviconUrl || null }
          : {}),
        ...(parsed.supportEmail !== undefined
          ? { supportEmail: parsed.supportEmail }
          : {}),
        ...(parsed.supportPhone !== undefined
          ? { supportPhone: parsed.supportPhone }
          : {}),
        ...(parsed.whatsappNumber !== undefined
          ? { whatsappNumber: parsed.whatsappNumber }
          : {}),
        ...(parsed.address !== undefined ? { address: parsed.address } : {}),
        ...(parsed.currencyCode !== undefined
          ? { currencyCode: parsed.currencyCode }
          : {}),
        ...(parsed.currencySymbol !== undefined
          ? { currencySymbol: parsed.currencySymbol }
          : {}),
        ...(parsed.primaryColor !== undefined
          ? { primaryColor: parsed.primaryColor }
          : {}),
        ...(parsed.secondaryColor !== undefined
          ? { secondaryColor: parsed.secondaryColor }
          : {}),
        ...(parsed.fontFamily !== undefined ? { fontFamily: parsed.fontFamily } : {}),
        ...(parsed.announcementText !== undefined
          ? { announcementText: parsed.announcementText }
          : {}),
        ...(parsed.announcementActive !== undefined
          ? { announcementActive: parsed.announcementActive }
          : {}),
        ...(parsed.showSearchBar !== undefined
          ? { showSearchBar: parsed.showSearchBar }
          : {}),
        ...(parsed.showWishlistButton !== undefined
          ? { showWishlistButton: parsed.showWishlistButton }
          : {}),
        ...(parsed.showCartButton !== undefined
          ? { showCartButton: parsed.showCartButton }
          : {}),
        ...(parsed.showAccountButton !== undefined
          ? { showAccountButton: parsed.showAccountButton }
          : {}),
        ...(parsed.showNewsletter !== undefined
          ? { showNewsletter: parsed.showNewsletter }
          : {}),
        ...(parsed.newsletterTitle !== undefined
          ? { newsletterTitle: parsed.newsletterTitle }
          : {}),
        ...(parsed.newsletterSubtitle !== undefined
          ? { newsletterSubtitle: parsed.newsletterSubtitle }
          : {}),
        ...(parsed.footerQuickTitle !== undefined
          ? { footerQuickTitle: parsed.footerQuickTitle }
          : {}),
        ...(parsed.footerUsefulTitle !== undefined
          ? { footerUsefulTitle: parsed.footerUsefulTitle }
          : {}),
        ...(parsed.footerCopyright !== undefined
          ? { footerCopyright: parsed.footerCopyright }
          : {}),
        ...(parsed.seoTitle !== undefined ? { seoTitle: parsed.seoTitle } : {}),
        ...(parsed.seoDescription !== undefined
          ? { seoDescription: parsed.seoDescription }
          : {}),
        ...(parsed.socialLinks !== undefined
          ? {
              socialLinks:
                parsed.socialLinks === null
                  ? Prisma.JsonNull
                  : (parsed.socialLinks as Prisma.InputJsonValue),
            }
          : {}),
        ...(parsed.paymentConfig !== undefined
          ? {
              paymentConfig:
                parsed.paymentConfig === null
                  ? Prisma.JsonNull
                  : (parsed.paymentConfig as Prisma.InputJsonValue),
            }
          : {}),
        ...(nextEmailConfig !== undefined
          ? { emailConfig: nextEmailConfig }
          : {}),
        ...(nextHomepageConfig !== undefined
          ? { homepageConfig: nextHomepageConfig }
          : {}),
      },
      create: {
        id: "default",
        ...(parsed.storeName ? { storeName: parsed.storeName } : {}),
      },
    });

    invalidateStorefrontCache([CACHE_TAGS.BOOTSTRAP, CACHE_TAGS.HOME], ["/"]);

    await recordAuditLog({
      actorAdminId: admin.adminId,
      actorEmail: admin.email,
      action: "STORE_SETTINGS_UPDATED",
      entityType: "StoreSetting",
      entityId: "default",
      beforeData: existing ? sanitizeSettingsForAdminResponse(existing) : null,
      afterData: sanitizeSettingsForAdminResponse(updated),
      ipAddress: getClientIp(request),
    });

    return ok(sanitizeSettingsForAdminResponse(updated));
  } catch (error) {
    return handleApiError(error);
  }
}
