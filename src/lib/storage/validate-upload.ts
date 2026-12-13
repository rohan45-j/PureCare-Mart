import path from "node:path";
import { BadRequestError } from "@/lib/utils/errors";

export const ALLOWED_UPLOAD_FOLDERS = new Set([
  "products",
  "categories",
  "brands",
  "banners",
  "settings",
]);

const EXT_TO_MIME: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

const SAFE_FILENAME_RE = /^[a-zA-Z0-9._-]+\.(jpg|jpeg|png|webp|svg|ico)$/i;

export function resolveSafeUploadPath(folder: string, filename: string): {
  filePath: string;
  contentType: string;
  isSvg: boolean;
} | null {
  if (!ALLOWED_UPLOAD_FOLDERS.has(folder) || !SAFE_FILENAME_RE.test(filename)) {
    return null;
  }

  const folderRoot = path.resolve(process.cwd(), "public", "uploads", folder);
  const resolved = path.resolve(folderRoot, filename);
  if (!resolved.startsWith(folderRoot + path.sep)) {
    return null;
  }

  const ext = path.extname(filename).toLowerCase();
  const contentType = EXT_TO_MIME[ext];
  if (!contentType) return null;

  return {
    filePath: resolved,
    contentType,
    isSvg: ext === ".svg",
  };
}

export const ALLOWED_IMAGE_MIMES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/svg+xml",
  "image/x-icon",
  "image/vnd.microsoft.icon",
]);

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

const MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/svg+xml": "svg",
  "image/x-icon": "ico",
  "image/vnd.microsoft.icon": "ico",
};

export function validateUploadedImageBuffer(params: {
  mimeType: string;
  size: number;
  buffer: Uint8Array;
}): { ext: string } {
  if (!ALLOWED_IMAGE_MIMES.has(params.mimeType)) {
    throw new BadRequestError(
      `Unsupported image type "${params.mimeType}". Allowed: JPG, PNG, WebP, SVG, ICO.`
    );
  }

  if (params.size <= 0 || params.size > MAX_UPLOAD_BYTES) {
    throw new BadRequestError("Image size must be between 1 byte and 5 MB");
  }

  const b = params.buffer;

  // Magic-byte verification for binary raster formats
  if (params.mimeType === "image/png") {
    const isPng =
      b.length >= 8 &&
      b[0] === 0x89 &&
      b[1] === 0x50 &&
      b[2] === 0x4e &&
      b[3] === 0x47;
    if (!isPng) throw new BadRequestError("Invalid PNG file header");
  } else if (params.mimeType === "image/jpeg") {
    const isJpg = b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
    if (!isJpg) throw new BadRequestError("Invalid JPEG file header");
  } else if (params.mimeType === "image/webp") {
    const riff =
      b.length >= 12 &&
      b[0] === 0x52 &&
      b[1] === 0x49 &&
      b[2] === 0x46 &&
      b[3] === 0x46 &&
      b[8] === 0x57 &&
      b[9] === 0x45 &&
      b[10] === 0x42 &&
      b[11] === 0x50;
    if (!riff) throw new BadRequestError("Invalid WebP file header");
  } else if (params.mimeType === "image/svg+xml") {
    const text = new TextDecoder().decode(b.slice(0, 512)).toLowerCase();
    if (!text.includes("<svg") || text.includes("<script")) {
      throw new BadRequestError("SVG must be valid and free of <script> tags");
    }
  }

  return { ext: MIME_TO_EXT[params.mimeType] ?? "png" };
}
