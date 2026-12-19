import nodemailer from "nodemailer";
import { prisma } from "@/lib/db/prisma";

export interface SendEmailPayload {
  to: string;
  subject: string;
  html: string;
}

export interface SmtpEmailConfig {
  provider: "smtp" | "resend" | "console";
  fromName: string;
  fromEmail: string;
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
  smtpUser: string;
  smtpPass: string;
}

function normalizeEmailConfig(
  raw: Record<string, unknown> | null | undefined,
  storeName?: string | null
): SmtpEmailConfig {
  const envProvider = (process.env.EMAIL_PROVIDER ?? "").toLowerCase();
  const envHost = process.env.SMTP_HOST ?? "";
  const envPort = Number(process.env.SMTP_PORT ?? "587");
  const envSecure =
    process.env.SMTP_SECURE === "true" || envPort === 465;
  const envUser = process.env.SMTP_USER ?? "";
  const envPass = process.env.SMTP_PASS ?? "";
  const envFrom = process.env.EMAIL_FROM ?? "no-reply@purecaremart.example";

  const rawProvider =
    typeof raw?.provider === "string" ? raw.provider.toLowerCase() : "";
  const provider: SmtpEmailConfig["provider"] =
    rawProvider === "smtp" || rawProvider === "resend" || rawProvider === "console"
      ? rawProvider
      : envProvider === "smtp" || envHost
        ? "smtp"
        : envProvider === "resend" && process.env.RESEND_API_KEY
          ? "resend"
          : "console";

  const port =
    typeof raw?.smtpPort === "number" && Number.isFinite(raw.smtpPort)
      ? raw.smtpPort
      : Number.isFinite(envPort)
        ? envPort
        : 587;

  const smtpSecure =
    typeof raw?.smtpSecure === "boolean"
      ? raw.smtpSecure
      : port === 465
        ? true
        : envSecure;

  return {
    provider,
    fromName:
      (typeof raw?.fromName === "string" && raw.fromName.trim()) ||
      storeName ||
      "PureCare Mart",
    fromEmail:
      (typeof raw?.fromEmail === "string" && raw.fromEmail.trim()) ||
      (typeof raw?.smtpUser === "string" && raw.smtpUser.includes("@")
        ? raw.smtpUser.trim()
        : "") ||
      envFrom,
    smtpHost:
      (typeof raw?.smtpHost === "string" && raw.smtpHost.trim()) || envHost,
    smtpPort: port,
    smtpSecure,
    smtpUser:
      (typeof raw?.smtpUser === "string" && raw.smtpUser.trim()) || envUser,
    smtpPass:
      typeof raw?.smtpPass === "string" && raw.smtpPass.length > 0
        ? raw.smtpPass
        : envPass,
  };
}

export async function getEffectiveEmailConfig(
  override?: Partial<SmtpEmailConfig>
): Promise<SmtpEmailConfig> {
  let dbSetting: { storeName: string; emailConfig: unknown } | null = null;
  try {
    dbSetting = await prisma.storeSetting.findUnique({
      where: { id: "default" },
      select: { storeName: true, emailConfig: true },
    });
  } catch {
    // Allow fallback to env vars when DB is unavailable (e.g. unit tests)
  }

  const raw =
    dbSetting?.emailConfig && typeof dbSetting.emailConfig === "object"
      ? (dbSetting.emailConfig as Record<string, unknown>)
      : null;

  const merged: Record<string, unknown> = {
    ...(raw ?? {}),
    ...(override
      ? Object.fromEntries(
          Object.entries(override).filter(([, v]) => v !== undefined)
        )
      : {}),
  };

  return normalizeEmailConfig(merged, dbSetting?.storeName);
}

function createSmtpTransport(cfg: SmtpEmailConfig) {
  return nodemailer.createTransport({
    host: cfg.smtpHost,
    port: cfg.smtpPort,
    secure: cfg.smtpSecure,
    auth:
      cfg.smtpUser || cfg.smtpPass
        ? { user: cfg.smtpUser, pass: cfg.smtpPass }
        : undefined,
  });
}

export async function sendEmail(
  payload: SendEmailPayload,
  options?: { throwOnError?: boolean }
): Promise<void> {
  const cfg = await getEffectiveEmailConfig();
  const fromFormatted = cfg.fromName
    ? `"${cfg.fromName.replace(/"/g, "")}" <${cfg.fromEmail}>`
    : cfg.fromEmail;

  if (cfg.provider === "smtp") {
    if (!cfg.smtpHost) {
      const msg = "SMTP host is not configured";
      console.error("[EMAIL_SMTP_ERROR]", msg);
      if (options?.throwOnError) throw new Error(msg);
      return;
    }

    try {
      const transporter = createSmtpTransport(cfg);
      await transporter.sendMail({
        from: fromFormatted,
        to: payload.to,
        subject: payload.subject,
        html: payload.html,
      });
    } catch (err) {
      console.error("[EMAIL_SMTP_ERROR]", err);
      if (options?.throwOnError) throw err;
    }
    return;
  }

  if (cfg.provider === "resend" && process.env.RESEND_API_KEY) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: fromFormatted,
          to: payload.to,
          subject: payload.subject,
          html: payload.html,
        }),
      });

      if (!res.ok) {
        const errorText = await res.text();
        console.error("[EMAIL_RESEND_ERROR]", errorText);
        if (options?.throwOnError) {
          throw new Error(`Resend API error: ${errorText}`);
        }
      }
    } catch (err) {
      console.error("[EMAIL_RESEND_ERROR]", err);
      if (options?.throwOnError) throw err;
    }
    return;
  }

  if (process.env.NODE_ENV !== "test") {
    console.info(
      `[EMAIL:${cfg.provider}] From=${fromFormatted} To=${payload.to} Subject="${payload.subject}"`
    );
  }
}

export async function verifyAndSendTestEmail(
  toEmail: string,
  override?: Partial<SmtpEmailConfig>
): Promise<{ provider: string; from: string }> {
  const cfg = await getEffectiveEmailConfig(override);
  const fromFormatted = cfg.fromName
    ? `"${cfg.fromName.replace(/"/g, "")}" <${cfg.fromEmail}>`
    : cfg.fromEmail;

  if (cfg.provider === "smtp") {
    if (!cfg.smtpHost) {
      throw new Error("SMTP Host is required to test SMTP delivery.");
    }
    const transporter = createSmtpTransport(cfg);
    await transporter.verify();
    await transporter.sendMail({
      from: fromFormatted,
      to: toEmail,
      subject: `SMTP Test Successful — ${cfg.fromName}`,
      html: `
        <div style="font-family:sans-serif;max-width:520px;margin:auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
          <h2 style="color:#128C7E;margin-top:0;">SMTP Configuration Verified</h2>
          <p style="color:#334155;font-size:14px;">
            Your SMTP mail server (<strong>${cfg.smtpHost}:${cfg.smtpPort}</strong>) is working properly for <strong>${cfg.fromName}</strong>.
          </p>
          <p style="color:#64748b;font-size:12px;">Password reset OTPs and order notifications will be delivered through this configuration.</p>
        </div>
      `,
    });
    return { provider: "smtp", from: fromFormatted };
  }

  if (cfg.provider === "resend") {
    if (!process.env.RESEND_API_KEY) {
      throw new Error("RESEND_API_KEY environment variable is not set.");
    }
    await sendEmail(
      {
        to: toEmail,
        subject: `Resend Test Successful — ${cfg.fromName}`,
        html: `<p>Your Resend email integration for <strong>${cfg.fromName}</strong> is working.</p>`,
      },
      { throwOnError: true }
    );
    return { provider: "resend", from: fromFormatted };
  }

  throw new Error(
    "Email provider is currently set to Console Mode. Switch provider to SMTP (or Resend) to send real emails."
  );
}

export async function sendOrderConfirmationEmail(params: {
  to?: string | null;
  orderNumber: string;
  customerName: string;
  totalAmount: number;
  paymentMethod: string;
}) {
  if (!params.to) return;

  await sendEmail({
    to: params.to,
    subject: `Order Confirmed — ${params.orderNumber}`,
    html: `
      <h2>Thank you for your order, ${params.customerName}!</h2>
      <p>Your order <strong>${params.orderNumber}</strong> has been received.</p>
      <p>Payment Method: <strong>${params.paymentMethod}</strong></p>
      <p>Total Amount: <strong>৳${params.totalAmount.toFixed(2)}</strong></p>
    `,
  });
}

export async function sendOrderStatusUpdateEmail(params: {
  to?: string | null;
  orderNumber: string;
  customerName: string;
  orderStatus: string;
  trackingNumber?: string | null;
  note?: string | null;
}) {
  if (!params.to) return;

  await sendEmail({
    to: params.to,
    subject: `Order ${params.orderNumber} Status: ${params.orderStatus}`,
    html: `
      <h2>Order Update for ${params.customerName}</h2>
      <p>Your order <strong>${params.orderNumber}</strong> is now <strong>${params.orderStatus}</strong>.</p>
      ${params.trackingNumber ? `<p>Tracking Number: <strong>${params.trackingNumber}</strong></p>` : ""}
      ${params.note ? `<p>Note: ${params.note}</p>` : ""}
    `,
  });
}

export async function sendPaymentConfirmationEmail(params: {
  to?: string | null;
  orderNumber: string;
  customerName: string;
  amount: number;
  provider: string;
  providerTrxId?: string | null;
}) {
  if (!params.to) return;

  await sendEmail({
    to: params.to,
    subject: `Payment Received — ${params.orderNumber}`,
    html: `
      <h2>Payment Confirmation</h2>
      <p>Hello ${params.customerName}, we received your payment of <strong>৳${params.amount.toFixed(2)}</strong> via <strong>${params.provider}</strong> for order <strong>${params.orderNumber}</strong>.</p>
      ${params.providerTrxId ? `<p>Transaction ID: <strong>${params.providerTrxId}</strong></p>` : ""}
    `,
  });
}

export async function sendPasswordResetEmail(params: {
  to: string;
  otp: string;
  resetUrl: string;
  storeName?: string;
}) {
  const brand = params.storeName || "PureCare Mart";
  await sendEmail(
    {
      to: params.to,
      subject: `${params.otp} is your ${brand} password reset OTP`,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;padding:28px;border:1px solid #e2e8f0;border-radius:16px;background:#ffffff;">
          <h2 style="color:#0f172a;margin:0 0 8px;">Password Reset Verification</h2>
          <p style="color:#475569;font-size:14px;line-height:1.5;margin:0 0 18px;">
            Use the 6-digit OTP code below to reset your <strong>${brand}</strong> password. This code is valid for <strong>15 minutes</strong>.
          </p>
          <div style="background:#f8fafc;border:2px dashed #128C7E;border-radius:12px;padding:18px;text-align:center;margin:0 0 20px;">
            <span style="font-size:32px;font-weight:800;letter-spacing:8px;color:#128C7E;">${params.otp}</span>
          </div>
          <p style="color:#475569;font-size:13px;line-height:1.5;margin:0 0 14px;">
            Or click the button below to reset directly:
          </p>
          <p style="text-align:center;margin:0 0 20px;">
            <a href="${params.resetUrl}" style="display:inline-block;background:#F05C4F;color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;padding:12px 24px;border-radius:10px;">
              Reset Password
            </a>
          </p>
          <p style="color:#94a3b8;font-size:12px;margin:0;">
            If you did not request a password reset, you can safely ignore this email.
          </p>
        </div>
      `,
    },
    { throwOnError: true }
  );
}
