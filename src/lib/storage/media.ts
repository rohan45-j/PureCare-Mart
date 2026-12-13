import crypto from "node:crypto";
import { BadRequestError } from "@/lib/utils/errors";

export interface SignedUploadConfig {
  provider: "cloudinary" | "local";
  uploadUrl?: string;
  cloudName?: string;
  apiKey?: string;
  timestamp: number;
  folder: string;
  signature?: string;
}

export function createSignedMediaUpload(folder = "products"): SignedUploadConfig {
  const provider = process.env.MEDIA_PROVIDER ?? "local";
  const timestamp = Math.floor(Date.now() / 1000);

  if (provider === "cloudinary") {
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
    const apiKey = process.env.CLOUDINARY_API_KEY;
    const apiSecret = process.env.CLOUDINARY_API_SECRET;

    if (!cloudName || !apiKey || !apiSecret) {
      throw new BadRequestError("Cloudinary credentials are not configured");
    }

    const paramsToSign = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
    const signature = crypto
      .createHash("sha1")
      .update(paramsToSign)
      .digest("hex");

    return {
      provider: "cloudinary",
      uploadUrl: `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
      cloudName,
      apiKey,
      timestamp,
      folder,
      signature,
    };
  }

  return {
    provider: "local",
    timestamp,
    folder,
  };
}
