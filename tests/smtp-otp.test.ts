import { describe, it, expect, vi, beforeEach } from "vitest";
import { emailConfigSchema } from "@/lib/validators/cms";
import { hashSessionToken } from "@/lib/auth/session";

const mockFindFirstUser = vi.fn();
const mockFindFirstToken = vi.fn();
const mockUpdateToken = vi.fn();
const mockUpdateUser = vi.fn();
const mockUpdateManySessions = vi.fn();
const mockUpdateManyTokens = vi.fn();
const mockCreateToken = vi.fn();
const mockSendPasswordResetEmail = vi.fn();

vi.mock("@/lib/db/prisma", () => ({
  prisma: {
    user: {
      findFirst: (...a: unknown[]) => mockFindFirstUser(...a),
    },
    passwordResetToken: {
      findFirst: (...a: unknown[]) => mockFindFirstToken(...a),
      update: (...a: unknown[]) => mockUpdateToken(...a),
      updateMany: (...a: unknown[]) => mockUpdateManyTokens(...a),
      create: (...a: unknown[]) => mockCreateToken(...a),
    },
    storeSetting: {
      findUnique: vi.fn().mockResolvedValue(null),
    },
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        user: { update: (...a: unknown[]) => mockUpdateUser(...a) },
        passwordResetToken: {
          update: (...a: unknown[]) => mockUpdateToken(...a),
          updateMany: (...a: unknown[]) => mockUpdateManyTokens(...a),
          create: (...a: unknown[]) => mockCreateToken(...a),
        },
        userSession: {
          updateMany: (...a: unknown[]) => mockUpdateManySessions(...a),
        },
      }),
  },
}));

vi.mock("@/lib/email/mailer", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/email/mailer")>();
  return {
    ...actual,
    sendPasswordResetEmail: (...a: unknown[]) => mockSendPasswordResetEmail(...a),
  };
});

describe("SMTP Config Validation & Password Reset OTP Flow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("validates emailConfigSchema for SMTP and rejects invalid ports", () => {
    const valid = emailConfigSchema.safeParse({
      provider: "smtp",
      fromName: "PureCare Mart",
      fromEmail: "no-reply@purecaremart.com",
      smtpHost: "smtp.gmail.com",
      smtpPort: 587,
      smtpSecure: false,
      smtpUser: "shop@gmail.com",
      smtpPass: "app-password-1234",
    });
    expect(valid.success).toBe(true);

    const invalidPort = emailConfigSchema.safeParse({
      provider: "smtp",
      smtpHost: "smtp.gmail.com",
      smtpPort: 99999,
    });
    expect(invalidPort.success).toBe(false);
  });

  it("generates a 6-digit OTP and sends reset email via forgot-password", async () => {
    mockFindFirstUser.mockResolvedValueOnce({
      id: "usr_1",
      email: "buyer@example.com",
      isActive: true,
      customerProfile: { id: "cust_1", email: "buyer@example.com" },
    });

    const { POST } = await import("@/app/api/auth/forgot-password/route");
    const req = new Request("http://localhost:3000/api/auth/forgot-password", {
      method: "POST",
      headers: {
        host: "localhost:3000",
        "content-type": "application/json",
      },
      body: JSON.stringify({ email: "buyer@example.com" }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(mockCreateToken).toHaveBeenCalledTimes(1);
    expect(mockSendPasswordResetEmail).toHaveBeenCalledTimes(1);

    const mailArgs = mockSendPasswordResetEmail.mock.calls[0][0];
    expect(mailArgs.to).toBe("buyer@example.com");
    expect(mailArgs.otp).toMatch(/^\d{6}$/);
    expect(mailArgs.resetUrl).toContain("/reset-password?token=");
  });

  it("verifies valid 6-digit OTP and increments attempts on wrong OTP", async () => {
    const email = "buyer@example.com";
    const correctOtp = "654321";
    const otpHash = hashSessionToken(`${email}:${correctOtp}`);

    mockFindFirstUser.mockResolvedValue({
      id: "usr_1",
      email,
      isActive: true,
      customerProfile: { id: "cust_1", email },
    });
    mockFindFirstToken.mockResolvedValue({
      id: "tok_1",
      userId: "usr_1",
      otpHash,
      attempts: 0,
      expiresAt: new Date(Date.now() + 600_000),
      usedAt: null,
    });

    const { POST } = await import("@/app/api/auth/verify-reset-otp/route");

    const badReq = new Request("http://localhost:3000/api/auth/verify-reset-otp", {
      method: "POST",
      headers: {
        host: "localhost:3000",
        "content-type": "application/json",
      },
      body: JSON.stringify({ email, otp: "111111" }),
    });
    const badRes = await POST(badReq);
    expect(badRes.status).toBe(400);
    expect(mockUpdateToken).toHaveBeenCalledWith({
      where: { id: "tok_1" },
      data: { attempts: { increment: 1 } },
    });

    const okReq = new Request("http://localhost:3000/api/auth/verify-reset-otp", {
      method: "POST",
      headers: {
        host: "localhost:3000",
        "content-type": "application/json",
      },
      body: JSON.stringify({ email, otp: correctOtp }),
    });
    const okRes = await POST(okReq);
    expect(okRes.status).toBe(200);
    const okBody = await okRes.json();
    expect(okBody.data.verified).toBe(true);
  });

  it("resets password with valid email + OTP and revokes active sessions", async () => {
    const email = "buyer@example.com";
    const otp = "987654";
    const otpHash = hashSessionToken(`${email}:${otp}`);

    mockFindFirstUser.mockResolvedValueOnce({
      id: "usr_1",
      email,
      isActive: true,
      customerProfile: { id: "cust_1", email },
    });
    mockFindFirstToken.mockResolvedValueOnce({
      id: "tok_2",
      userId: "usr_1",
      otpHash,
      attempts: 0,
      expiresAt: new Date(Date.now() + 600_000),
      usedAt: null,
    });

    const { POST } = await import("@/app/api/auth/reset-password/route");
    const req = new Request("http://localhost:3000/api/auth/reset-password", {
      method: "POST",
      headers: {
        host: "localhost:3000",
        "content-type": "application/json",
      },
      body: JSON.stringify({ email, otp, password: "NewStrongPassword123!" }),
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(mockUpdateUser).toHaveBeenCalledTimes(1);
    expect(mockUpdateManySessions).toHaveBeenCalledTimes(1);
  });
});
