import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { enforceSameOrigin } from "@/lib/auth/origin";
import { requireAdminPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/constants/permissions";
import {
  ALLOWED_UPLOAD_FOLDERS,
  validateUploadedImageBuffer,
} from "@/lib/storage/validate-upload";
import { created, handleApiError } from "@/lib/utils/api-response";
import { BadRequestError } from "@/lib/utils/errors";

export async function POST(request: Request) {
  try {
    enforceSameOrigin(request);
    await requireAdminPermission([
      PERMISSIONS.PRODUCTS_WRITE,
      PERMISSIONS.CATEGORIES_WRITE,
      PERMISSIONS.BRANDS_WRITE,
      PERMISSIONS.CMS_WRITE,
      PERMISSIONS.SETTINGS_WRITE,
    ]);

    const formData = await request.formData();
    const file = formData.get("file");
    const rawFolder = String(formData.get("folder") ?? "products");
    const folder = ALLOWED_UPLOAD_FOLDERS.has(rawFolder)
      ? rawFolder
      : "products";

    if (!(file instanceof File)) {
      throw new BadRequestError("A valid image file field is required");
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = new Uint8Array(arrayBuffer);

    const { ext } = validateUploadedImageBuffer({
      mimeType: file.type,
      size: file.size,
      buffer,
    });

    const provider = process.env.MEDIA_PROVIDER ?? "local";

    if (provider === "cloudinary") {
      const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
      const apiKey = process.env.CLOUDINARY_API_KEY;
      const apiSecret = process.env.CLOUDINARY_API_SECRET;
      if (!cloudName || !apiKey || !apiSecret) {
        throw new BadRequestError("Cloudinary credentials are not configured");
      }

      const timestamp = Math.floor(Date.now() / 1000);
      const signature = crypto
        .createHash("sha1")
        .update(`folder=${folder}&timestamp=${timestamp}${apiSecret}`)
        .digest("hex");

      const cloudForm = new FormData();
      cloudForm.append("file", file, file.name);
      cloudForm.append("api_key", apiKey);
      cloudForm.append("timestamp", String(timestamp));
      cloudForm.append("folder", folder);
      cloudForm.append("signature", signature);

      const res = await fetch(
        `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
        { method: "POST", body: cloudForm }
      );
      const json = (await res.json()) as {
        secure_url?: string;
        public_id?: string;
        error?: { message?: string };
      };
      if (!res.ok || !json.secure_url) {
        throw new BadRequestError(
          json.error?.message || "Cloudinary upload failed"
        );
      }

      return created({
        url: json.secure_url,
        publicId: json.public_id ?? null,
      });
    }

    // Local disk storage under public/uploads/<folder>/
    // Serverless hosts (Vercel / Netlify) ship a read-only filesystem, so
    // writing here can never work in production. Fail with a clear message
    // instead of a cryptic EROFS error.
    if (
      process.env.VERCEL ||
      process.env.NETLIFY ||
      process.env.AWS_LAMBDA_FUNCTION_NAME
    ) {
      throw new BadRequestError(
        "Local image storage is unavailable on serverless hosting. Set MEDIA_PROVIDER=cloudinary with CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET (see docs/DEPLOYMENT-GUIDE.md)."
      );
    }

    const filename = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}.${ext}`;
    const targetDir = path.join(process.cwd(), "public", "uploads", folder);
    await fs.mkdir(targetDir, { recursive: true });
    await fs.writeFile(path.join(targetDir, filename), buffer);

    return created({
      url: `/api/uploads/${folder}/${filename}`,
      publicId: null,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
