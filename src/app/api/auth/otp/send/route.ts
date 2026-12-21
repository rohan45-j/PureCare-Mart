import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { enforceSameOrigin } from "@/lib/auth/origin";
import {
  createPhoneOtpChallenge,
  isValidBdPhone,
  normalizeBdPhone,
  sendSmsOtp,
} from "@/lib/sms/otp-provider";
import { handleApiError } from "@/lib/utils/api-response";
import { enforceRateLimit, getClientIp } from "@/lib/utils/rate-limit";

export const PHONE_OTP_COOKIE = "phone_otp_challenge";

const sendPhoneOtpSchema = z.object({
  phone: z
    .string()
    .trim()
    .refine(
      (val) => isValidBdPhone(val),
      "Enter a valid 11-digit Bangladesh mobile number (e.g. 017XXXXXXXX)"
    ),
});

export async function POST(request: Request) {
  try {
    enforceSameOrigin(request);

    const body = await request.json();
    const parsed = sendPhoneOtpSchema.parse(body);
    const cleanPhone = normalizeBdPhone(parsed.phone);

    const ip = getClientIp(request);
    enforceRateLimit(`phone-otp-send-ip:${ip}`, 10, 10 * 60 * 1000);
    enforceRateLimit(`phone-otp-send:${cleanPhone}`, 5, 10 * 60 * 1000);

    const otp = String(crypto.randomInt(100000, 1000000));
    const smsRes = await sendSmsOtp({
      phone: cleanPhone,
      otp,
      expiresMinutes: 5,
    });

    const { challengeToken, expiresAt } = createPhoneOtpChallenge(cleanPhone, otp);

    const response = NextResponse.json(
      {
        success: true,
        data: {
          phone: cleanPhone,
          expiresInSeconds: 300,
          mode: smsRes.mode,
          provider: smsRes.provider,
          challengeToken,
          ...(smsRes.testOtpPreview
            ? { testOtpPreview: smsRes.testOtpPreview }
            : {}),
          message:
            smsRes.mode === "test"
              ? `Test mode OTP generated for ${cleanPhone}. Use the demo OTP below to sign in.`
              : `A 6-digit verification code has been sent to ${cleanPhone}.`,
        },
      },
      { status: 200 }
    );

    response.cookies.set(PHONE_OTP_COOKIE, challengeToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      expires: expiresAt,
    });

    return response;
  } catch (error) {
    return handleApiError(error);
  }
}
