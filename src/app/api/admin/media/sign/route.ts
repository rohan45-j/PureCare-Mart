import { z } from "zod";
import { enforceSameOrigin } from "@/lib/auth/origin";
import { requireAdminPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { createSignedMediaUpload } from "@/lib/storage/media";
import { handleApiError, ok } from "@/lib/utils/api-response";

const signSchema = z.object({
  folder: z.enum(["products", "categories", "brands", "banners", "settings"]).default("products"),
});

export async function POST(request: Request) {
  try {
    enforceSameOrigin(request);
    await requireAdminPermission([PERMISSIONS.PRODUCTS_WRITE, PERMISSIONS.CMS_WRITE]);
    const body = await request.json();
    const { folder } = signSchema.parse(body);

    const signed = createSignedMediaUpload(folder);
    return ok(signed);
  } catch (error) {
    return handleApiError(error);
  }
}
