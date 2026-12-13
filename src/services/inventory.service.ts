import { InventoryTransactionType } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { BadRequestError, NotFoundError } from "@/lib/utils/errors";
import { createAdminNotification } from "./audit.service";

export async function adjustVariantInventory(params: {
  variantId: string;
  quantityDelta: number;
  type: InventoryTransactionType;
  note: string;
  actorAdminId: string;
  lowStockThreshold?: number;
}) {
  const result = await prisma.$transaction(async (tx) => {
    const inventory = await tx.inventory.findUnique({
      where: { variantId: params.variantId },
      include: {
        variant: {
          include: { product: { select: { id: true, title: true } } },
        },
      },
    });

    if (!inventory) {
      throw new NotFoundError("Inventory record not found for variant");
    }

    const nextQty = inventory.quantityOnHand + params.quantityDelta;
    if (nextQty < 0) {
      throw new BadRequestError(
        `Adjustment would result in negative stock (${nextQty})`
      );
    }

    const updated = await tx.inventory.update({
      where: { id: inventory.id },
      data: {
        quantityOnHand: nextQty,
        ...(params.lowStockThreshold !== undefined
          ? { lowStockThreshold: params.lowStockThreshold }
          : {}),
      },
      include: {
        variant: {
          include: { product: { select: { id: true, title: true } } },
        },
      },
    });

    const transaction = await tx.inventoryTransaction.create({
      data: {
        inventoryId: inventory.id,
        variantId: params.variantId,
        type: params.type,
        quantityDelta: params.quantityDelta,
        balanceAfter: nextQty,
        referenceType: "MANUAL",
        note: params.note,
        actorAdminId: params.actorAdminId,
      },
    });

    return { updated, transaction };
  });

  if (
    result.updated.quantityOnHand <= result.updated.lowStockThreshold
  ) {
    await createAdminNotification({
      type: "LOW_STOCK",
      title: "Low Stock Alert",
      message: `${result.updated.variant.product.title} (${result.updated.variant.sku}) has ${result.updated.quantityOnHand} units left.`,
      targetUrl: "/admin/inventory",
    });
  }

  return result;
}
