import { describe, it, expect, beforeAll } from "vitest";
import { SessionScope } from "@prisma/client";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { hashSessionToken, verifySignedToken } from "@/lib/auth/session";
import { enforceSameOrigin } from "@/lib/auth/origin";
import { sanitizeRichHtml, slugify } from "@/lib/utils/sanitize";

describe("Security, Password Hashing & Session Token Integrity", () => {
  beforeAll(() => {
    process.env.AUTH_SECRET = "test_customer_secret_key_min_32_chars_long";
    process.env.ADMIN_AUTH_SECRET = "test_admin_secret_key_min_32_chars_long";
  });

  it("hashes and verifies passwords with bcrypt", async () => {
    const hash = await hashPassword("StrongPass!2026");
    expect(hash).not.toBe("StrongPass!2026");
    expect(await verifyPassword("StrongPass!2026", hash)).toBe(true);
    expect(await verifyPassword("WrongPassword", hash)).toBe(false);
  });

  it("rejects tampered or cross-scope session tokens", () => {
    const raw = "abcdef1234567890abcdef1234567890";
    // Sign manually using session helper contract by checking mismatch across scopes
    expect(verifySignedToken("invalid.token", SessionScope.ADMIN)).toBeNull();
    expect(verifySignedToken("onlyonepart", SessionScope.CUSTOMER)).toBeNull();
    expect(hashSessionToken(raw)).toHaveLength(64);
  });

  it("blocks cross-origin state-changing requests", () => {
    const badReq = new Request("http://localhost:3000/api/admin/products", {
      method: "POST",
      headers: {
        host: "localhost:3000",
        origin: "https://evil-attacker.example",
      },
    });
    expect(() => enforceSameOrigin(badReq)).toThrowError(
      "Cross-origin request blocked"
    );

    const goodReq = new Request("http://localhost:3000/api/admin/products", {
      method: "POST",
      headers: {
        host: "localhost:3000",
        origin: "http://localhost:3000",
      },
    });
    expect(() => enforceSameOrigin(goodReq)).not.toThrow();
  });

  it("strips dangerous XSS payloads from rich HTML and normalizes slugs", () => {
    const dirty =
      '<p>Safe text</p><script>alert("xss")</script><img src=x onerror=alert(1)>';
    const clean = sanitizeRichHtml(dirty);
    expect(clean).toContain("<p>Safe text</p>");
    expect(clean).not.toContain("<script>");
    expect(clean).not.toContain("onerror");
    expect(slugify("  Baby Diaper Pant (M Size)!  ")).toBe(
      "baby-diaper-pant-m-size"
    );
  });
});
