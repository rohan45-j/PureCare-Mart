import { describe, it, expect } from "vitest";
import {
  calculateWeightShippingFee,
  formatWeight,
  inferZoneCodeFromCity,
  resolveZoneForAddress,
} from "@/lib/shipping/weight-and-location";
import { productInputSchema } from "@/lib/validators/catalog";
import { shippingMethodInputSchema } from "@/lib/validators/commerce";

describe("Weight-Based Delivery Charge & Address Zone Resolution", () => {
  it("charges only base fee when parcel weight is at or below baseWeightGrams", () => {
    const res = calculateWeightShippingFee({
      baseFee: 80,
      freeShippingMin: null,
      netOrderAmount: 500,
      totalWeightGrams: 1000,
      baseWeightGrams: 1000,
      weightStepGrams: 1000,
      extraWeightFee: 20,
      maxWeightGrams: null,
    });
    expect(res.baseShippingFee).toBe(80);
    expect(res.weightSurcharge).toBe(0);
    expect(res.shippingFee).toBe(80);
    expect(res.exceededMaxWeight).toBe(false);
  });

  it("adds per-step surcharge for Inside Dhaka and Outside Dhaka above base weight", () => {
    const inside = calculateWeightShippingFee({
      baseFee: 80,
      freeShippingMin: null,
      netOrderAmount: 500,
      totalWeightGrams: 2500, // 1500g excess -> 2 steps of 1000g
      baseWeightGrams: 1000,
      weightStepGrams: 1000,
      extraWeightFee: 20,
      maxWeightGrams: null,
    });
    expect(inside.extraSteps).toBe(2);
    expect(inside.weightSurcharge).toBe(40);
    expect(inside.shippingFee).toBe(120);

    const outside = calculateWeightShippingFee({
      baseFee: 150,
      freeShippingMin: null,
      netOrderAmount: 500,
      totalWeightGrams: 2500,
      baseWeightGrams: 1000,
      weightStepGrams: 1000,
      extraWeightFee: 30,
      maxWeightGrams: null,
    });
    expect(outside.weightSurcharge).toBe(60);
    expect(outside.shippingFee).toBe(210);
  });

  it("flags exceededMaxWeight and respects freeShippingMin", () => {
    const overMax = calculateWeightShippingFee({
      baseFee: 80,
      freeShippingMin: null,
      netOrderAmount: 500,
      totalWeightGrams: 6000,
      baseWeightGrams: 1000,
      weightStepGrams: 1000,
      extraWeightFee: 20,
      maxWeightGrams: 5000,
    });
    expect(overMax.exceededMaxWeight).toBe(true);

    const free = calculateWeightShippingFee({
      baseFee: 80,
      freeShippingMin: 2000,
      netOrderAmount: 2500,
      totalWeightGrams: 2500,
      baseWeightGrams: 1000,
      weightStepGrams: 1000,
      extraWeightFee: 20,
      maxWeightGrams: null,
    });
    expect(free.isFreeShipping).toBe(true);
    expect(free.shippingFee).toBe(0);
  });

  it("infers INSIDE_DHAKA vs OUTSIDE_DHAKA and resolves zones from city", () => {
    expect(inferZoneCodeFromCity("Dhaka")).toBe("INSIDE_DHAKA");
    expect(inferZoneCodeFromCity("  dhaka city ")).toBe("INSIDE_DHAKA");
    expect(inferZoneCodeFromCity("Chattogram")).toBe("OUTSIDE_DHAKA");

    const zones = [
      { id: "z1", name: "Inside Dhaka City", code: "INSIDE_DHAKA", isDefault: true },
      { id: "z2", name: "Outside Dhaka City", code: "OUTSIDE_DHAKA", isDefault: false },
    ];
    expect(resolveZoneForAddress(zones, "Dhaka")?.id).toBe("z1");
    expect(resolveZoneForAddress(zones, "Sylhet")?.id).toBe("z2");
  });

  it("formats weights cleanly in g and kg", () => {
    expect(formatWeight(0)).toBe("0 g");
    expect(formatWeight(450)).toBe("450 g");
    expect(formatWeight(1500)).toBe("1.5 kg");
  });

  it("validates product weightGrams and shipping method weight config schemas", () => {
    const prod = productInputSchema.parse({
      title: "Baby Formula 800g",
      categoryId: "cat_1",
      baseRegularPrice: 1200,
      baseSalePrice: 1100,
      weightGrams: 800,
      variants: [
        {
          sku: "BF-800",
          title: "800g Tin",
          regularPrice: 1200,
          salePrice: 1100,
          weightGrams: 850,
          stockQty: 15,
        },
      ],
    });
    expect(prod.weightGrams).toBe(800);
    expect(prod.variants[0].weightGrams).toBe(850);

    const method = shippingMethodInputSchema.parse({
      shippingZoneId: "zone_1",
      name: "Standard Dhaka",
      code: "dhk_std",
      fee: 80,
      baseWeightGrams: 1000,
      weightStepGrams: 500,
      extraWeightFee: 15,
      maxWeightGrams: 10000,
    });
    expect(method.code).toBe("DHK_STD");
    expect(method.baseWeightGrams).toBe(1000);
    expect(method.weightStepGrams).toBe(500);
    expect(method.extraWeightFee).toBe(15);
    expect(method.maxWeightGrams).toBe(10000);
  });
});
