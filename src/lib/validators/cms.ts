import { z } from "zod";

const mediaUrlSchema = z
  .string()
  .trim()
  .refine(
    (val) =>
      (val.startsWith("/") && !val.startsWith("//")) ||
      /^https?:\/\//i.test(val),
    "Must be a valid http(s) URL or local /uploads/ path"
  );

export const safeHrefSchema = z
  .string()
  .trim()
  .max(300)
  .refine(
    (val) =>
      val === "#" ||
      (val.startsWith("/") && !val.startsWith("//")) ||
      /^https?:\/\//i.test(val),
    "Destination URL must be relative (/path) or http(s)://"
  );

export const bannerInputSchema = z.object({
  title: z.string().trim().min(2).max(120),
  subtitle: z.string().trim().max(255).optional().nullable(),
  desktopImageUrl: mediaUrlSchema,
  mobileImageUrl: mediaUrlSchema.optional().nullable().or(z.literal("")),
  targetUrl: safeHrefSchema.optional().nullable().or(z.literal("")),
  placement: z.enum(["HERO", "PROMO"]).default("HERO"),
  sortOrder: z.coerce.number().int().min(0).optional().default(0),
  startsAt: z.string().datetime().optional().nullable(),
  endsAt: z.string().datetime().optional().nullable(),
  isActive: z.boolean().optional().default(true),
});

export const pageInputSchema = z.object({
  title: z.string().trim().min(2).max(160),
  slug: z.string().trim().min(2).max(160).optional(),
  contentHtml: z.string().min(1),
  metaTitle: z.string().trim().max(200).optional().nullable(),
  metaDescription: z.string().trim().max(500).optional().nullable(),
  isPublished: z.boolean().optional().default(true),
});

const hexColorSchema = z.string().trim().regex(/^#[0-9A-Fa-f]{6}$/);

export const cardThemeSchema = z.object({
  cardBgColor: hexColorSchema.optional(),
  cardBorderColor: hexColorSchema.optional(),
  cardHoverBorderColor: hexColorSchema.optional(),
  cartBtnColor: hexColorSchema.optional(),
  orderBtnColor: hexColorSchema.optional(),
  heartColor: hexColorSchema.optional(),
  heartActiveColor: hexColorSchema.optional(),
  offerBadgeColor: hexColorSchema.optional(),
});

export const emailConfigSchema = z.object({
  provider: z.enum(["smtp", "resend", "console"]).default("console"),
  fromName: z.string().trim().max(120).optional().default(""),
  fromEmail: z.string().trim().email().optional().or(z.literal("")),
  smtpHost: z.string().trim().max(200).optional().default(""),
  smtpPort: z.coerce.number().int().min(1).max(65535).optional().default(587),
  smtpSecure: z.boolean().optional().default(false),
  smtpUser: z.string().trim().max(200).optional().default(""),
  smtpPass: z.string().max(300).optional(),
});

export const storeSettingUpdateSchema = z.object({
  storeName: z.string().trim().min(2).max(120).optional(),
  tagline: z.string().trim().max(255).optional(),
  logoUrl: mediaUrlSchema.optional().nullable().or(z.literal("")),
  faviconUrl: mediaUrlSchema.optional().nullable().or(z.literal("")),
  supportEmail: z.string().trim().email().optional(),
  supportPhone: z.string().trim().min(6).max(30).optional(),
  whatsappNumber: z.string().trim().max(30).optional().nullable(),
  address: z.string().trim().max(300).optional(),
  currencyCode: z.string().trim().min(3).max(5).optional(),
  currencySymbol: z.string().trim().min(1).max(5).optional(),
  primaryColor: hexColorSchema.optional(),
  secondaryColor: hexColorSchema.optional(),
  fontFamily: z.string().trim().min(2).max(80).optional(),
  announcementText: z.string().trim().max(300).optional().nullable(),
  announcementActive: z.boolean().optional(),
  showSearchBar: z.boolean().optional(),
  showWishlistButton: z.boolean().optional(),
  showCartButton: z.boolean().optional(),
  showAccountButton: z.boolean().optional(),
  showNewsletter: z.boolean().optional(),
  newsletterTitle: z.string().trim().max(160).optional(),
  newsletterSubtitle: z.string().trim().max(300).optional(),
  footerQuickTitle: z.string().trim().min(2).max(60).optional(),
  footerUsefulTitle: z.string().trim().min(2).max(60).optional(),
  footerCopyright: z.string().trim().max(200).optional().nullable(),
  seoTitle: z.string().trim().max(200).optional().nullable(),
  seoDescription: z.string().trim().max(500).optional().nullable(),
  socialLinks: z.record(z.string()).optional().nullable(),
  paymentConfig: z.record(z.unknown()).optional().nullable(),
  emailConfig: emailConfigSchema.optional().nullable(),
  homepageConfig: z.record(z.unknown()).optional().nullable(),
  cardTheme: cardThemeSchema.optional().nullable(),
});
