import { describe, it, expect } from "vitest";
import {
  resolveSafeUploadPath,
  validateUploadedImageBuffer,
} from "@/lib/storage/validate-upload";

describe("Admin Media Upload File Validation", () => {
  it("accepts valid PNG magic bytes within size limit", () => {
    const pngBytes = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00,
    ]);
    const res = validateUploadedImageBuffer({
      mimeType: "image/png",
      size: pngBytes.length,
      buffer: pngBytes,
    });
    expect(res.ext).toBe("png");
  });

  it("rejects spoofed PNG header", () => {
    const fakeBytes = new Uint8Array([0x00, 0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07]);
    expect(() =>
      validateUploadedImageBuffer({
        mimeType: "image/png",
        size: fakeBytes.length,
        buffer: fakeBytes,
      })
    ).toThrow("Invalid PNG file header");
  });

  it("rejects unsupported MIME types such as executable or HTML", () => {
    const bytes = new Uint8Array([0x3c, 0x68, 0x74, 0x6d, 0x6c, 0x3e]);
    expect(() =>
      validateUploadedImageBuffer({
        mimeType: "text/html",
        size: bytes.length,
        buffer: bytes,
      })
    ).toThrow("Unsupported image type");
  });

  it("rejects SVG containing <script> XSS payloads", () => {
    const svg = new TextEncoder().encode('<svg><script>alert(1)</script></svg>');
    expect(() =>
      validateUploadedImageBuffer({
        mimeType: "image/svg+xml",
        size: svg.length,
        buffer: svg,
      })
    ).toThrow("free of <script>");
  });

  it("rejects files larger than 5 MB", () => {
    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    expect(() =>
      validateUploadedImageBuffer({
        mimeType: "image/png",
        size: 6 * 1024 * 1024,
        buffer: pngBytes,
      })
    ).toThrow("between 1 byte and 5 MB");
  });

  it("validates upload serving paths and blocks traversal/disallowed folders", () => {
    const valid = resolveSafeUploadPath("settings", "1796990170178-2c9ac4af3c6b.png");
    expect(valid).not.toBeNull();
    expect(valid?.contentType).toBe("image/png");

    expect(resolveSafeUploadPath("settings", "../secret.png")).toBeNull();
    expect(resolveSafeUploadPath("etc", "passwd.png")).toBeNull();
    expect(resolveSafeUploadPath("products", "payload.html")).toBeNull();
  });
});
