import fs from "node:fs/promises";
import { NextResponse } from "next/server";
import { resolveSafeUploadPath } from "@/lib/storage/validate-upload";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ folder: string; filename: string }> }
) {
  const { folder, filename } = await context.params;
  const resolved = resolveSafeUploadPath(folder, filename);

  if (!resolved) {
    return new NextResponse("Not Found", { status: 404 });
  }

  try {
    const fileBuffer = await fs.readFile(resolved.filePath);
    const headers: Record<string, string> = {
      "Content-Type": resolved.contentType,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "public, max-age=31536000, immutable",
    };

    if (resolved.isSvg) {
      headers["Content-Security-Policy"] = "default-src 'none'; sandbox";
    }

    return new NextResponse(fileBuffer, { status: 200, headers });
  } catch {
    return new NextResponse("Not Found", { status: 404 });
  }
}
