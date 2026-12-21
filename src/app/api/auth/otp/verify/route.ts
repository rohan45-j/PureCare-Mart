import { NextResponse } from "next/server";
import { z } from "zod";
import { enforceSameOrigin } from "@/lib/auth/origin";
import { CUSTOMER_SESSION_COOKIE } from "@/lib/auth/session";
import {
  isValidBdPhone,
  normalizeBdPhone,
  verifyPhoneOtpChallenge,
} from "@/lib/sms/otp-provider";
import { handleApiError } from "@/lib/utils/api-response";
import { BadRequestError } from "@/lib/utils/errors";
import { enforceRateLimit, getClientIp } from "@/lib/utils/rate-limit";
import { loginOrRegisterWithPhoneOtp } from "@/services/auth.service";
import { mergeGuestCartToCustomer } from "@/services/cart.service";
import { PHONE_OTP_COOKIE } from "../send/route";

const verifyPhoneOtpSchema = z.object({
  phone: z
    .string()
    .trim()
    .refine(
      (val) => isValidBdPhone(val),
      "Enter a valid 11-digit Bangladesh mobile number (e.g. 017XXXXXXXX)"
    ),
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Please enter the 6-digit OTP code"),
  challengeToken: z.string().min(10).optional(),
});

function readCookieFromHeader(cookieHeader: string | null, name: string): string | undefined {
  if (!cookieHeader) return undefined;
  for (const part of cookieHeader.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === name) return decodeURIComponent(rest.join("="));
  }
  return undefined;
}

export async function POST(request: Request) {
  try {
    enforceSameOrigin(request);

    const body = await request.json();
    const parsed = verifyPhoneOtpSchema.parse(body);
    const cleanPhone = normalizeBdPhone(parsed.phone);

    const ip = getClientIp(request);
    enforceRateLimit(`phone-otp-verify-ip:${ip}`, 15, 10 * 60 * 1000);
    enforceRateLimit(`phone-otp-verify:${cleanPhone}`, 6, 10 * 60 * 1000);

    const cookieToken = readCookieFromHeader(
      request.headers.get("cookie"),
      PHONE_OTP_COOKIE
    );
    const challengeToken = parsed.challengeToken || cookieToken;

    if (!verifyPhoneOtpChallenge(challengeToken, cleanPhone, parsed.otp)) {
      throw new BadRequestError("Invalid or expired OTP code. Please try again.");
    }

    const result = await loginOrRegisterWithPhoneOtp({
      phone: cleanPhone,
      ipAddress: ip,
      userAgent: request.headers.get("user-agent") ?? undefined,
    });

    const response = NextResponse.json(
      {
        success: true,
        data: {
          customer: result.customer,
          isNewAccount: result.isNewAccount,
        },
      },
      { status: 200 }
    );

    response.cookies.set(CUSTOMER_SESSION_COOKIE, result.session.signedValue, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      expires: result.session.expiresAt,
    });
    response.cookies.delete(PHONE_OTP_COOKIE);

    await mergeGuestCartToCustomer(result.customer.id);

    return response;
  } catch (error) {
    return handleApiError(error);
  }
}
