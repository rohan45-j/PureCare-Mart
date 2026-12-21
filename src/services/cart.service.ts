import crypto from "node:crypto";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db/prisma";
import { CART_TOKEN_COOKIE } from "@/lib/auth/session";
import { BadRequestError, NotFoundError } from "@/lib/utils/errors";

const CART_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 days

async function getOrCreateCart(customerId?: string | null) {
  const cookieStore = await cookies();
  let guestToken = cookieStore.get(CART_TOKEN_COOKIE)?.value;

  if (customerId) {
    let customerCart = await prisma.cart.findFirst({
      where: { customerId },
    });
    if (!customerCart) {
      customerCart = await prisma.cart.create({
        data: { customerId },
      });
    }
    return customerCart;
  }

  if (guestToken) {
    const existing = await prisma.cart.findUnique({ where: { guestToken } });
    if (existing) return existing;
  }

  guestToken = crypto.randomBytes(24).toString("hex");
  const expiresAt = new Date(Date.now() + CART_TTL_MS);

  const created = await prisma.cart.create({
    data: { guestToken, expiresAt },
  });

  cookieStore.set(CART_TOKEN_COOKIE, guestToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });

  return created;
}

export async function getCartDetails(customerId?: string | null) {
  const cookieStore = await cookies();
  const guestToken = cookieStore.get(CART_TOKEN_COOKIE)?.value;

  const cart = customerId
    ? await prisma.cart.findFirst({
        where: { customerId },
        include: {
          items: {
            orderBy: { createdAt: "asc" },
            include: {
              variant: {
                include: {
                  inventory: true,
                  product: {
                    include: {
                      category: { select: { name: true, slug: true } },
                      images: {
                        orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }],
                        take: 1,
                      },
                    },
                  },
                },
              },
            },
          },
        },
      })
    : guestToken
      ? await prisma.cart.findUnique({
          where: { guestToken },
          include: {
            items: {
              orderBy: { createdAt: "asc" },
              include: {
                variant: {
                  include: {
                    inventory: true,
                    product: {
                      include: {
                        category: { select: { name: true, slug: true } },
                        images: {
                          orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }],
                          take: 1,
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        })
      : null;

  const items = cart?.items ?? [];
  let subtotal = 0;
  let productDiscount = 0;

  for (const item of items) {
    if (!item.selected) continue;
    const reg = Number(item.variant.regularPrice);
    const sale = Number(item.variant.salePrice);
    subtotal += reg * item.quantity;
    productDiscount += Math.max(0, reg - sale) * item.quantity;
  }

  return {
    cartId: cart?.id ?? null,
    items,
    summary: {
      itemCount: items.reduce((sum, i) => sum + i.quantity, 0),
      selectedCount: items
        .filter((i) => i.selected)
        .reduce((sum, i) => sum + i.quantity, 0),
      subtotal: Math.round(subtotal * 100) / 100,
      productDiscount: Math.round(productDiscount * 100) / 100,
      total: Math.round((subtotal - productDiscount) * 100) / 100,
    },
  };
}

export async function addCartItem(params: {
  customerId?: string | null;
  variantId: string;
  quantity: number;
}) {
  const variant = await prisma.productVariant.findUnique({
    where: { id: params.variantId },
    include: { inventory: true, product: true },
  });

  if (!variant || !variant.isActive || !variant.product.isActive) {
    throw new NotFoundError("Product variant is unavailable");
  }

  const available = variant.inventory?.quantityOnHand ?? 0;
  if (available < params.quantity) {
    throw new BadRequestError(`Only ${available} units available in stock`);
  }

  const cart = await getOrCreateCart(params.customerId);

  const existingItem = await prisma.cartItem.findUnique({
    where: {
      cartId_variantId: { cartId: cart.id, variantId: variant.id },
    },
  });

  const nextQty = (existingItem?.quantity ?? 0) + params.quantity;
  if (nextQty > available) {
    throw new BadRequestError(
      `Cannot exceed available stock (${available} units)`
    );
  }

  await prisma.cartItem.upsert({
    where: {
      cartId_variantId: { cartId: cart.id, variantId: variant.id },
    },
    update: { quantity: nextQty, selected: true },
    create: {
      cartId: cart.id,
      variantId: variant.id,
      quantity: params.quantity,
      selected: true,
    },
  });

  return getCartDetails(params.customerId);
}

export async function mergeGuestCartToCustomer(customerId: string) {
  let cookieStore: Awaited<ReturnType<typeof cookies>> | null = null;
  let guestToken: string | undefined;
  try {
    cookieStore = await cookies();
    guestToken = cookieStore.get(CART_TOKEN_COOKIE)?.value;
  } catch {
    return;
  }
  if (!guestToken) return;

  const guestCart = await prisma.cart.findUnique({
    where: { guestToken },
    include: {
      items: {
        include: { variant: { include: { inventory: true } } },
      },
    },
  });

  if (!guestCart || guestCart.items.length === 0) return;

  await prisma.$transaction(async (tx) => {
    let customerCart = await tx.cart.findFirst({ where: { customerId } });
    if (!customerCart) {
      customerCart = await tx.cart.create({ data: { customerId } });
    }

    for (const gItem of guestCart.items) {
      const available = gItem.variant.inventory?.quantityOnHand ?? 0;
      if (available <= 0) continue;

      const existing = await tx.cartItem.findUnique({
        where: {
          cartId_variantId: {
            cartId: customerCart.id,
            variantId: gItem.variantId,
          },
        },
      });

      const mergedQty = Math.min(
        available,
        (existing?.quantity ?? 0) + gItem.quantity
      );

      await tx.cartItem.upsert({
        where: {
          cartId_variantId: {
            cartId: customerCart.id,
            variantId: gItem.variantId,
          },
        },
        update: { quantity: mergedQty },
        create: {
          cartId: customerCart.id,
          variantId: gItem.variantId,
          quantity: mergedQty,
          selected: gItem.selected,
        },
      });
    }

    await tx.cart.delete({ where: { id: guestCart.id } });
  });

  try {
    cookieStore?.delete(CART_TOKEN_COOKIE);
  } catch {
    // ignore outside request scope
  }
}
