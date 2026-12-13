import { cookies } from "next/headers";
import { enforceSameOrigin } from "@/lib/auth/origin";
import { CART_TOKEN_COOKIE, getCustomerAuthContext } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { handleApiError, ok } from "@/lib/utils/api-response";
import { BadRequestError, NotFoundError } from "@/lib/utils/errors";
import { cartUpdateItemSchema } from "@/lib/validators/commerce";
import { getCartDetails } from "@/services/cart.service";

async function findOwnedCartItem(itemId: string, customerId?: string | null) {
  const cookieStore = await cookies();
  const guestToken = cookieStore.get(CART_TOKEN_COOKIE)?.value;

  const item = await prisma.cartItem.findUnique({
    where: { id: itemId },
    include: {
      cart: true,
      variant: { include: { inventory: true } },
    },
  });

  if (!item) throw new NotFoundError("Cart item not found");

  const ownsByCustomer = customerId && item.cart.customerId === customerId;
  const ownsByGuest = !customerId && guestToken && item.cart.guestToken === guestToken;

  if (!ownsByCustomer && !ownsByGuest) {
    throw new NotFoundError("Cart item not found");
  }

  return item;
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ itemId: string }> }
) {
  try {
    enforceSameOrigin(request);
    const { itemId } = await context.params;
    const customer = await getCustomerAuthContext();
    const body = await request.json();
    const parsed = cartUpdateItemSchema.parse(body);

    const item = await findOwnedCartItem(itemId, customer?.customerId);

    if (parsed.quantity === 0) {
      await prisma.cartItem.delete({ where: { id: item.id } });
    } else {
      if (parsed.quantity !== undefined) {
        const available = item.variant.inventory?.quantityOnHand ?? 0;
        if (parsed.quantity > available) {
          throw new BadRequestError(`Only ${available} units available in stock`);
        }
      }

      await prisma.cartItem.update({
        where: { id: item.id },
        data: {
          ...(parsed.quantity !== undefined ? { quantity: parsed.quantity } : {}),
          ...(parsed.selected !== undefined ? { selected: parsed.selected } : {}),
        },
      });
    }

    const cart = await getCartDetails(customer?.customerId);
    return ok(cart);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ itemId: string }> }
) {
  try {
    enforceSameOrigin(request);
    const { itemId } = await context.params;
    const customer = await getCustomerAuthContext();
    const item = await findOwnedCartItem(itemId, customer?.customerId);

    await prisma.cartItem.delete({ where: { id: item.id } });
    const cart = await getCartDetails(customer?.customerId);
    return ok(cart);
  } catch (error) {
    return handleApiError(error);
  }
}
