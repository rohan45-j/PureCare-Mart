import { describe, expect, it } from "vitest";
import {
  BN_DICT,
  EN_DICT,
  translate,
  translateKnownLabel,
} from "@/lib/i18n/dictionaries";
import { normalizeLocale } from "@/lib/i18n/types";

describe("Bilingual EN/BN i18n Dictionary & Helpers", () => {
  it("normalizes supported locales cleanly with English default", () => {
    expect(normalizeLocale(undefined)).toBe("en");
    expect(normalizeLocale("en")).toBe("en");
    expect(normalizeLocale("bn")).toBe("bn");
    expect(normalizeLocale("bn-BD")).toBe("bn");
    expect(normalizeLocale("fr")).toBe("en");
  });

  it("ensures complete 1:1 translation key parity between English and Bengali", () => {
    const enKeys = Object.keys(EN_DICT).sort();
    const bnKeys = Object.keys(BN_DICT).sort();
    expect(bnKeys).toEqual(enKeys);

    for (const key of enKeys) {
      const bnVal = BN_DICT[key as keyof typeof BN_DICT];
      expect(bnVal.trim().length).toBeGreaterThan(0);
    }
  });

  it("interpolates variables cleanly in both languages", () => {
    expect(translate("en", "catalog.showing", { count: 10, total: 35 })).toBe(
      "Showing 10 of 35 products"
    );
    expect(translate("bn", "catalog.showing", { count: 10, total: 35 })).toBe(
      "35টি পণ্যের মধ্যে 10টি দেখানো হচ্ছে"
    );
  });

  it("translates common seeded navigation, section, zone, and order status labels into Bengali", () => {
    expect(translateKnownLabel("bn", "Home")).toBe("হোম");
    expect(translateKnownLabel("bn", "Flash Deals")).toBe("ফ্ল্যাশ ডিল");
    expect(translateKnownLabel("bn", "Inside Dhaka City")).toBe("ঢাকার ভেতরে");
    expect(translateKnownLabel("bn", "PENDING")).toBe("অপেক্ষমান");
    expect(translateKnownLabel("en", "Flash Deals")).toBe("Flash Deals");
  });
});
