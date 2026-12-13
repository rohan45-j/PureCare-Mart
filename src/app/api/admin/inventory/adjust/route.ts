import { InventoryTransactionType } from "@prisma/client";
import { enforceSameOrigin } from "@/lib/auth/origin";
import { requireAdminPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { handleApiError, ok } from "@/lib/utils/api-response";
import { getClientIp } from "@/lib/utils/rate-limit";
import { inventoryAdjustSchema } from "@/lib/validators/catalog";
import { recordAuditLog } from "@/services/audit.service";
import { adjustVariantInventory } from "@/services/inventory.service";
import { CACHE_TAGS, invalidateStorefrontCache } from "@/lib/cache/storefront-cache";

export async function POST(request: Request) {
  try {
    enforceSameOrigin(request);
    const admin = await requireAdminPermission(PERMISSIONS.INVENTORY_WRITE);
    const body = await request.json();
    const parsed = inventoryAdjustSchema.parse(body);

    const result = await adjustVariantInventory({
      variantId: parsed.variantId,
      quantityDelta: parsed.quantityDelta,
      type: parsed.type as InventoryTransactionType,
      note: parsed.note,
      actorAdminId: admin.adminId,
      lowStockThreshold: parsed.lowStockThreshold,
    });

    await recordAuditLog({
      actorAdminId: admin.adminId,
      actorEmail: admin.email,
      action: "INVENTORY_ADJUSTED",
      entityType: "Inventory",
      entityId: result.updated.id,
      afterData: {
        variantId: parsed.variantId,
        delta: parsed.quantityDelta,
        balanceAfter: result.updated.quantityOnHand,
        note: parsed.note,
      },
      ipAddress: getClientIp(request),
    });

    invalidateStorefrontCache([CACHE_TAGS.PRODUCTS, CACHE_TAGS.HOME], ["/", "/products"]);
    return ok(result);
  } catch (error) {
    return handleApiError(error);
  }
}
