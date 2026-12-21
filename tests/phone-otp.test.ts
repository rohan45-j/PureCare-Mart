import { afterAll, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/db/prisma";
import {
  createPhoneOtpChallenge,
  isValidBdPhone,
  normalizeBdPhone,
  verifyPhoneOtpChallenge,
} from "@/lib/sms/otp-provider";
import { POST as sendOtpRoute } from "@/app/api/auth/otp/send/route";
import { POST as verifyOtpRoute } from "@/app/api/auth/otp/verify/route";
import { POST as placeOrderRoute } from "@/app/api/checkout/place-order/route";

const TEST_PHONE = "01799887766";
const ORIGIN = "http://localhost:3000";

function jsonReq(url: string, body: unknown, cookieHeader?: string) {
  return new Request(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      origin: ORIGIN,
      ...(cookieHeader ? { cookie: cookieHeader } : {}),
    },
    body: JSON.stringify(body),
  });
}

describe("Phone OTP Auto-Login & Pluggable SMS Gateway", () => {
  afterAll(async () => {
    await prisma.user.deleteMany({ where: { phone: TEST_PHONE } });
    await prisma.customer.deleteMany({ where: { phone: TEST_PHONE } });
  });

  it("normalizes and validates Bangladesh mobile numbers accurately", () => {
    expect(normalizeBdPhone("+8801712-345678")).toBe("01712345678");
    expect(normalizeBdPhone("8801812345678")).toBe("01812345678");
    expect(isValidBdPhone("01911223344")).toBe(true);
    expect(isValidBdPhone("+8801711223344")).toBe(true);
    expect(isValidBdPhone("01211223344")).toBe(false);
    expect(isValidBdPhone("12345")).toBe(false);
  });

  it("enforces phone-bound HMAC challenge and single-use replay protection", () => {
    const { challengeToken } = createPhoneOtpChallenge("01712345678", "654321");

    expect(verifyPhoneOtpChallenge(challengeToken, "01700000000", "654321")).toBe(
      false
    );
    expect(verifyPhoneOtpChallenge(challengeToken, "01712345678", "000000")).toBe(
      false
    );
    expect(verifyPhoneOtpChallenge(challengeToken, "01712345678", "654321")).toBe(
      true
    );
    // Replay of the exact same challenge must fail
    expect(verifyPhoneOtpChallenge(challengeToken, "01712345678", "654321")).toBe(
      false
    );
  });

  it("sends test OTP, auto-registers a new customer on first verify, and logs in returning customer", async () => {
    process.env.SMS_OTP_MODE = "test";
    process.env.SMS_OTP_PROVIDER = "test_console";

    await prisma.user.deleteMany({ where: { phone: TEST_PHONE } });
    await prisma.customer.deleteMany({ where: { phone: TEST_PHONE } });

    // 1. Send OTP for brand-new number
    const sendRes1 = await sendOtpRoute(
      jsonReq(`${ORIGIN}/api/auth/otp/send`, { phone: `+88${TEST_PHONE}` })
    );
    expect(sendRes1.status).toBe(200);
    const sendJson1 = await sendRes1.json();
    expect(sendJson1.success).toBe(true);
    expect(sendJson1.data.mode).toBe("test");
    expect(sendJson1.data.testOtpPreview).toMatch(/^\d{6}$/);
    expect(sendJson1.data.challengeToken).toBeTruthy();

    // 2. Verify OTP -> auto-creates User + Customer + sets customer_session cookie
    const verifyRes1 = await verifyOtpRoute(
      jsonReq(`${ORIGIN}/api/auth/otp/verify`, {
        phone: TEST_PHONE,
        otp: sendJson1.data.testOtpPreview,
        challengeToken: sendJson1.data.challengeToken,
      })
    );
    expect(verifyRes1.status).toBe(200);
    const verifyJson1 = await verifyRes1.json();
    expect(verifyJson1.success).toBe(true);
    expect(verifyJson1.data.isNewAccount).toBe(true);
    expect(verifyJson1.data.customer.phone).toBe(TEST_PHONE);
    expect(verifyRes1.headers.get("set-cookie")).toContain("customer_session=");

    // 3. Second OTP login -> recognizes returning customer (isNewAccount: false)
    const sendRes2 = await sendOtpRoute(
      jsonReq(`${ORIGIN}/api/auth/otp/send`, { phone: TEST_PHONE })
    );
    const sendJson2 = await sendRes2.json();
    const verifyRes2 = await verifyOtpRoute(
      jsonReq(`${ORIGIN}/api/auth/otp/verify`, {
        phone: TEST_PHONE,
        otp: sendJson2.data.testOtpPreview,
        challengeToken: sendJson2.data.challengeToken,
      })
    );
    expect(verifyRes2.status).toBe(200);
    const verifyJson2 = await verifyRes2.json();
    expect(verifyJson2.data.isNewAccount).toBe(false);
    expect(verifyJson2.data.customer.id).toBe(verifyJson1.data.customer.id);
  });

  it("dispatches live HTTP SMS gateway without exposing testOtpPreview when SMS_OTP_MODE=live", async () => {
    const prevMode = process.env.SMS_OTP_MODE;
    const prevProvider = process.env.SMS_OTP_PROVIDER;
    const prevUrl = process.env.SMS_API_URL;
    const prevKey = process.env.SMS_API_KEY;
    const prevFetch = globalThis.fetch;

    const mockFetch = vi.fn(async () => new Response("OK", { status: 200 }));
    globalThis.fetch = mockFetch as unknown as typeof fetch;

    try {
      process.env.SMS_OTP_MODE = "live";
      process.env.SMS_OTP_PROVIDER = "custom_http";
      process.env.SMS_API_URL = "https://sms-gateway.example.com/send";
      process.env.SMS_API_KEY = "live-secret-key";

      const res = await sendOtpRoute(
        jsonReq(`${ORIGIN}/api/auth/otp/send`, { phone: "01899887766" })
      );
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.success).toBe(true);
      expect(json.data.mode).toBe("live");
      expect(json.data.provider).toBe("custom_http");
      expect(json.data.testOtpPreview).toBeUndefined();
      expect(mockFetch).toHaveBeenCalledTimes(1);
    } finally {
      globalThis.fetch = prevFetch;
      process.env.SMS_OTP_MODE = prevMode;
      process.env.SMS_OTP_PROVIDER = prevProvider;
      process.env.SMS_API_URL = prevUrl;
      process.env.SMS_API_KEY = prevKey;
    }
  });

  it("blocks unauthenticated order placement until customer verifies phone OTP", async () => {
    const res = await placeOrderRoute(
      jsonReq(`${ORIGIN}/api/checkout/place-order`, {
        customerName: "Guest User",
        customerPhone: "01712345678",
        shippingAddress: "House 1, Dhaka",
        shippingCity: "Dhaka",
        shippingZoneId: "zone_1",
        paymentMethod: "COD",
      })
    );
    expect(res.status).toBe(401);
    const json = await res.json();
    expect(json.success).toBe(false);
    expect(json.error.message).toContain("OTP");
  });
});
