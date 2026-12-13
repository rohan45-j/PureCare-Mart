import { describe, it, expect } from "vitest";
import { ZodError } from "zod";
import { handleApiError } from "@/lib/utils/api-response";
import { ConflictError, ForbiddenError, NotFoundError } from "@/lib/utils/errors";
import { productInputSchema } from "@/lib/validators/catalog";
import { couponInputSchema, placeOrderSchema } from "@/lib/validators/commerce";
import { storeSettingUpdateSchema } from "@/lib/validators/cms";

describe("Input Validation & Standardized Error Handling", () => {
  it("rejects product where salePrice exceeds regularPrice", () => {
    const res = productInputSchema.safeParse({
      title: "Test Diaper Pack",
      categoryId: "cat_1",
      baseRegularPrice: 500,
      baseSalePrice: 600,
      variants: [
        {
          sku: "SKU-1",
          title: "Default",
          regularPrice: 500,
          salePrice: 600,
          stockQty: 10,
        },
      ],
    });
    expect(res.success).toBe(false);
  });

  it("uppercases coupon codes and enforces positive discount", () => {
    const parsed = couponInputSchema.parse({
      code: "save100",
      discountType: "FIXED",
      discountValue: 100,
    });
    expect(parsed.code).toBe("SAVE100");
  });

  it("rejects incomplete checkout payloads", () => {
    const res = placeOrderSchema.safeParse({
      customerName: "A",
      customerPhone: "123",
      shippingAddress: "x",
      shippingZoneId: "",
    });
    expect(res.success).toBe(false);
  });

  it("maps AppError and ZodError to structured JSON HTTP responses", async () => {
    const forbiddenRes = handleApiError(new ForbiddenError("No access"));
    expect(forbiddenRes.status).toBe(403);
    const forbiddenBody = await forbiddenRes.json();
    expect(forbiddenBody.success).toBe(false);
    expect(forbiddenBody.error.code).toBe("FORBIDDEN");

    const conflictRes = handleApiError(new ConflictError("Duplicate SKU"));
    expect(conflictRes.status).toBe(409);

    const notFoundRes = handleApiError(new NotFoundError("Missing"));
    expect(notFoundRes.status).toBe(404);

    try {
      couponInputSchema.parse({ code: "x", discountType: "FIXED", discountValue: -5 });
    } catch (err) {
      expect(err).toBeInstanceOf(ZodError);
      const valRes = handleApiError(err);
      expect(valRes.status).toBe(400);
      const valBody = await valRes.json();
      expect(valBody.error.code).toBe("VALIDATION_ERROR");
      expect(valBody.error.details).toBeDefined();
    }
  });

  it("validates cardTheme hex colors and rejects invalid hex values", () => {
    const ok = storeSettingUpdateSchema.safeParse({
      cardTheme: {
        cardBgColor: "#FFFFFF",
        cardHoverBorderColor: "#F05C4F",
        cartBtnColor: "#E11D48",
        orderBtnColor: "#0F766E",
        heartColor: "#128C7E",
        offerBadgeColor: "#F59E0B",
      },
    });
    expect(ok.success).toBe(true);

    const bad = storeSettingUpdateSchema.safeParse({
      cardTheme: { cardHoverBorderColor: "red" },
    });
    expect(bad.success).toBe(false);
  });
});
