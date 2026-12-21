import crypto from "node:crypto";
import { AppError, BadRequestError } from "@/lib/utils/errors";

/**
 * ============================================================================
 * PLUGGABLE SMS OTP PROVIDER ADAPTER
 * ============================================================================
 * Configure via environment variables (.env or Vercel Environment Variables):
 *   SMS_OTP_MODE="test" | "live"          (default: "test")
 *   SMS_OTP_PROVIDER="test_console"       ("test_console" | "bulksmsbd" | "greenweb" | "sslwireless" | "custom_http")
 *   SMS_API_URL="https://..."             (Live SMS Gateway endpoint URL)
 *   SMS_API_KEY="your-api-key-or-token"
 *   SMS_SENDER_ID="YourBrand"
 *   SMS_API_METHOD="POST" | "GET"         (used by custom_http adapter)
 *
 * See docs/SMS_OTP_GATEWAY_GUIDE.md for complete provider switch examples.
 * ============================================================================
 */

export type SmsOtpMode = "test" | "live";
export type SmsOtpProviderName =
  | "test_console"
  | "bulksmsbd"
  | "greenweb"
  | "sslwireless"
  | "custom_http";

export interface SmsSendInput {
  phone: string;
  otp: string;
  expiresMinutes?: number;
}

export interface SmsSendResult {
  delivered: boolean;
  mode: SmsOtpMode;
  provider: string;
  messageId?: string;
  /** Only populated when SMS_OTP_MODE="test" for QA/demo testing convenience */
  testOtpPreview?: string;
}

const PHONE_OTP_TTL_MS = 1000 * 60 * 5; // 5 minutes
const usedChallengeNonces = new Map<string, number>();

function pruneUsedNonces(now: number) {
  for (const [nonce, exp] of usedChallengeNonces.entries()) {
    if (exp <= now) usedChallengeNonces.delete(nonce);
  }
}

/**
 * Normalizes Bangladesh phone numbers (+8801XXXXXXXXX, 8801XXXXXXXXX, 01XXXXXXXXX)
 * into canonical 11-digit local format "01XXXXXXXXX".
 */
export function normalizeBdPhone(raw: string): string {
  const digitsOnly = raw.replace(/[\s\-()]/g, "");
  let normalized = digitsOnly;
  if (normalized.startsWith("+88")) {
    normalized = normalized.slice(3);
  } else if (normalized.startsWith("88") && normalized.length === 13) {
    normalized = normalized.slice(2);
  }
  return normalized;
}

export function isValidBdPhone(raw: string): boolean {
  const phone = normalizeBdPhone(raw);
  return /^01[3-9]\d{8}$/.test(phone);
}

export function resolveSmsOtpMode(): SmsOtpMode {
  return process.env.SMS_OTP_MODE?.trim().toLowerCase() === "live"
    ? "live"
    : "test";
}

export function resolveSmsOtpProvider(): SmsOtpProviderName {
  const raw = process.env.SMS_OTP_PROVIDER?.trim().toLowerCase();
  if (
    raw === "bulksmsbd" ||
    raw === "greenweb" ||
    raw === "sslwireless" ||
    raw === "custom_http"
  ) {
    return raw;
  }
  return resolveSmsOtpMode() === "live" ? "custom_http" : "test_console";
}

function getOtpSecret(): string {
  const secret = process.env.AUTH_SECRET?.trim();
  if (!secret || secret.length < 16) {
    throw new AppError(
      "Server configuration error: AUTH_SECRET (min 16 characters) is missing in environment variables.",
      500,
      "INTERNAL_ERROR"
    );
  }
  return secret;
}

function signChallengePayload(payloadB64: string): string {
  return crypto
    .createHmac("sha256", getOtpSecret())
    .update(payloadB64)
    .digest("hex");
}

/**
 * Creates a stateless, tamper-proof HMAC-signed OTP challenge bound to `phone`.
 */
export function createPhoneOtpChallenge(phone: string, otp: string): {
  challengeToken: string;
  expiresAt: Date;
} {
  const cleanPhone = normalizeBdPhone(phone);
  const nonce = crypto.randomBytes(12).toString("hex");
  const expiresAtMs = Date.now() + PHONE_OTP_TTL_MS;
  const otpDigest = crypto
    .createHmac("sha256", getOtpSecret())
    .update(`${cleanPhone}:${otp}:${expiresAtMs}:${nonce}`)
    .digest("hex");

  const payloadB64 = Buffer.from(
    JSON.stringify({ phone: cleanPhone, exp: expiresAtMs, nonce, digest: otpDigest }),
    "utf8"
  ).toString("base64url");

  const sig = signChallengePayload(payloadB64);
  return {
    challengeToken: `${payloadB64}.${sig}`,
    expiresAt: new Date(expiresAtMs),
  };
}

/**
 * Verifies a signed phone OTP challenge and marks its nonce single-use.
 */
export function verifyPhoneOtpChallenge(
  challengeToken: string | undefined,
  phone: string,
  otp: string
): boolean {
  if (!challengeToken) return false;
  const [payloadB64, providedSig] = challengeToken.split(".");
  if (!payloadB64 || !providedSig) return false;

  const expectedSig = signChallengePayload(payloadB64);
  const providedBuf = Buffer.from(providedSig, "hex");
  const expectedBuf = Buffer.from(expectedSig, "hex");
  if (
    providedBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(providedBuf, expectedBuf)
  ) {
    return false;
  }

  let parsed: { phone: string; exp: number; nonce: string; digest: string };
  try {
    parsed = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
  } catch {
    return false;
  }

  const now = Date.now();
  pruneUsedNonces(now);

  const cleanPhone = normalizeBdPhone(phone);
  if (parsed.phone !== cleanPhone) return false;
  if (!Number.isFinite(parsed.exp) || parsed.exp < now) return false;
  if (usedChallengeNonces.has(parsed.nonce)) return false;

  const expectedDigest = crypto
    .createHmac("sha256", getOtpSecret())
    .update(`${cleanPhone}:${otp.trim()}:${parsed.exp}:${parsed.nonce}`)
    .digest("hex");

  const digestBuf = Buffer.from(parsed.digest, "hex");
  const expectedDigestBuf = Buffer.from(expectedDigest, "hex");
  if (
    digestBuf.length !== expectedDigestBuf.length ||
    !crypto.timingSafeEqual(digestBuf, expectedDigestBuf)
  ) {
    return false;
  }

  usedChallengeNonces.set(parsed.nonce, parsed.exp);
  return true;
}

// ============================================================================
// PROVIDER ADAPTERS
// ============================================================================

async function sendViaTestConsole(input: SmsSendInput): Promise<SmsSendResult> {
  const mins = input.expiresMinutes ?? 5;
  console.info(
    `[SMS_OTP_TEST] To: ${input.phone} | OTP: ${input.otp} | Valid for ${mins} mins`
  );
  return {
    delivered: true,
    mode: "test",
    provider: "test_console",
    testOtpPreview: input.otp,
  };
}

async function sendViaBulkSmsBd(
  input: SmsSendInput,
  message: string
): Promise<SmsSendResult> {
  const url =
    process.env.SMS_API_URL?.trim() || "https://bulksmsbd.net/api/smsapi";
  const apiKey = process.env.SMS_API_KEY?.trim();
  const senderId = process.env.SMS_SENDER_ID?.trim();
  if (!apiKey || !senderId) {
    throw new BadRequestError(
      "BulkSMSBD live mode requires SMS_API_KEY and SMS_SENDER_ID in environment variables"
    );
  }

  const params = new URLSearchParams({
    api_key: apiKey,
    type: "text",
    number: `88${normalizeBdPhone(input.phone)}`,
    senderid: senderId,
    message,
  });

  const res = await fetch(`${url}?${params.toString()}`, { method: "GET" });
  const text = await res.text();
  if (!res.ok) {
    throw new BadRequestError(`BulkSMSBD request failed (${res.status}): ${text}`);
  }
  return { delivered: true, mode: "live", provider: "bulksmsbd" };
}

async function sendViaGreenWeb(
  input: SmsSendInput,
  message: string
): Promise<SmsSendResult> {
  const url =
    process.env.SMS_API_URL?.trim() || "https://api.greenweb.com.bd/api.php";
  const token = process.env.SMS_API_KEY?.trim();
  if (!token) {
    throw new BadRequestError(
      "GreenWeb live mode requires SMS_API_KEY (token) in environment variables"
    );
  }

  const form = new URLSearchParams({
    token,
    to: normalizeBdPhone(input.phone),
    message,
  });

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: form.toString(),
  });
  const text = await res.text();
  if (!res.ok) {
    throw new BadRequestError(`GreenWeb request failed (${res.status}): ${text}`);
  }
  return { delivered: true, mode: "live", provider: "greenweb" };
}

async function sendViaSslWireless(
  input: SmsSendInput,
  message: string
): Promise<SmsSendResult> {
  const url =
    process.env.SMS_API_URL?.trim() ||
    "https://smsplus.sslwireless.com/api/v3/send-sms";
  const apiToken = process.env.SMS_API_KEY?.trim();
  const sid = process.env.SMS_SENDER_ID?.trim();
  if (!apiToken || !sid) {
    throw new BadRequestError(
      "SSL Wireless live mode requires SMS_API_KEY (api_token) and SMS_SENDER_ID (sid)"
    );
  }

  const msisdn = `88${normalizeBdPhone(input.phone)}`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      api_token: apiToken,
      sid,
      msisdn,
      sms: message,
      csms_id: crypto.randomUUID().replace(/-/g, "").slice(0, 18),
    }),
  });

  const json = (await res.json().catch(() => null)) as {
    status?: string;
    error_message?: string;
  } | null;
  if (!res.ok || (json?.status && json.status !== "SUCCESS")) {
    throw new BadRequestError(
      json?.error_message || `SSL Wireless request failed (${res.status})`
    );
  }
  return { delivered: true, mode: "live", provider: "sslwireless" };
}

/**
 * Generic Custom HTTP / REST SMS Gateway Adapter.
 * Update or customize this function if your live SMS vendor uses custom field names.
 */
async function sendViaCustomHttp(
  input: SmsSendInput,
  message: string
): Promise<SmsSendResult> {
  const apiUrl = process.env.SMS_API_URL?.trim();
  const apiKey = process.env.SMS_API_KEY?.trim();
  const senderId = process.env.SMS_SENDER_ID?.trim() || "PureCare";
  const method =
    process.env.SMS_API_METHOD?.trim().toUpperCase() === "GET" ? "GET" : "POST";

  if (!apiUrl) {
    throw new BadRequestError(
      "Live SMS mode is enabled without SMS_API_URL configured. Switch SMS_OTP_MODE=\"test\" or configure SMS_API_URL."
    );
  }

  const cleanPhone = normalizeBdPhone(input.phone);

  if (method === "GET") {
    const target = new URL(apiUrl);
    if (apiKey) target.searchParams.set("api_key", apiKey);
    target.searchParams.set("senderid", senderId);
    target.searchParams.set("to", `88${cleanPhone}`);
    target.searchParams.set("message", message);

    const res = await fetch(target.toString(), { method: "GET" });
    if (!res.ok) {
      throw new BadRequestError(`SMS gateway HTTP ${res.status}`);
    }
    return { delivered: true, mode: "live", provider: "custom_http" };
  }

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (apiKey) {
    headers["Authorization"] = `Bearer ${apiKey}`;
    headers["x-api-key"] = apiKey;
  }

  const res = await fetch(apiUrl, {
    method: "POST",
    headers,
    body: JSON.stringify({
      phone: `88${cleanPhone}`,
      localPhone: cleanPhone,
      otp: input.otp,
      senderId,
      message,
    }),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new BadRequestError(`SMS gateway HTTP ${res.status}: ${text.slice(0, 160)}`);
  }

  return { delivered: true, mode: "live", provider: "custom_http" };
}

/**
 * Main entry point used by /api/auth/otp/send to deliver a login/registration OTP.
 */
export async function sendSmsOtp(input: SmsSendInput): Promise<SmsSendResult> {
  const mode = resolveSmsOtpMode();
  const provider = resolveSmsOtpProvider();
  const mins = input.expiresMinutes ?? 5;
  const message = `Your PureCare Mart login OTP is ${input.otp}. Valid for ${mins} minutes. Do not share this code.`;

  if (mode === "test" || provider === "test_console") {
    return sendViaTestConsole(input);
  }

  try {
    switch (provider) {
      case "bulksmsbd":
        return await sendViaBulkSmsBd(input, message);
      case "greenweb":
        return await sendViaGreenWeb(input, message);
      case "sslwireless":
        return await sendViaSslWireless(input, message);
      case "custom_http":
      default:
        return await sendViaCustomHttp(input, message);
    }
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new BadRequestError(
      err instanceof Error
        ? `SMS gateway error: ${err.message}`
        : "Unable to reach SMS gateway"
    );
  }
}
