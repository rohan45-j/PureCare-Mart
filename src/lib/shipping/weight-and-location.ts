export const ADDRESS_LABELS = ["Home", "Office", "Hometown", "Other"] as const;
export type AddressLabel = (typeof ADDRESS_LABELS)[number];

export const DHAKA_AREAS = [
  "Adabor",
  "Azimpur",
  "Badda",
  "Banani",
  "Banasree",
  "Bangshal",
  "Baridhara",
  "Bashundhara R/A",
  "Cantonment",
  "Dakshinkhan",
  "Dhanmondi",
  "Farmgate",
  "Gulshan",
  "Hazaribagh",
  "Jatrabari",
  "Kafrul",
  "Kalabagan",
  "Khilgaon",
  "Khilkhet",
  "Lalbagh",
  "Malibagh",
  "Mirpur",
  "Mohammadpur",
  "Motijheel",
  "Mugda",
  "New Market",
  "Pallabi",
  "Paltan",
  "Ramna",
  "Rampura",
  "Shahbagh",
  "Sher-e-Bangla Nagar",
  "Shyampur",
  "Sutrapur",
  "Tejgaon",
  "Turag",
  "Uttara",
  "Vatara",
  "Wari",
] as const;

export const OUTSIDE_DHAKA_CITIES = [
  "Bagerhat",
  "Bandarban",
  "Barguna",
  "Barishal",
  "Bhola",
  "Bogura",
  "Brahmanbaria",
  "Chandpur",
  "Chapainawabganj",
  "Chattogram",
  "Chuadanga",
  "Cox's Bazar",
  "Cumilla",
  "Dinajpur",
  "Faridpur",
  "Feni",
  "Gaibandha",
  "Gazipur",
  "Gopalganj",
  "Habiganj",
  "Jamalpur",
  "Jashore",
  "Jhalokathi",
  "Jhenaidah",
  "Joypurhat",
  "Keraniganj",
  "Khagrachhari",
  "Khulna",
  "Kishoreganj",
  "Kurigram",
  "Kushtia",
  "Lakshmipur",
  "Lalmonirhat",
  "Madaripur",
  "Magura",
  "Manikganj",
  "Meherpur",
  "Moulvibazar",
  "Munshiganj",
  "Mymensingh",
  "Naogaon",
  "Narail",
  "Narayanganj",
  "Narsingdi",
  "Natore",
  "Netrokona",
  "Nilphamari",
  "Noakhali",
  "Pabna",
  "Panchagarh",
  "Patuakhali",
  "Pirojpur",
  "Rajbari",
  "Rajshahi",
  "Rangamati",
  "Rangpur",
  "Satkhira",
  "Savar",
  "Shariatpur",
  "Sherpur",
  "Sirajganj",
  "Sunamganj",
  "Sylhet",
  "Tangail",
  "Thakurgaon",
  "Tongi",
] as const;

export type DeliveryRegionCode = "INSIDE_DHAKA" | "OUTSIDE_DHAKA";

export interface SavedDeliveryLocation {
  region: DeliveryRegionCode;
  city: string;
  area?: string | null;
  addressId?: string | null;
  label?: string | null;
}

export function inferZoneCodeFromCity(
  city?: string | null
): DeliveryRegionCode {
  const normalized = (city ?? "").trim().toLowerCase();
  if (
    normalized === "dhaka" ||
    normalized === "dhaka city" ||
    normalized === "dhaka metro" ||
    normalized === "inside dhaka" ||
    normalized === "ঢাকা"
  ) {
    return "INSIDE_DHAKA";
  }
  return "OUTSIDE_DHAKA";
}

export function resolveZoneForAddress<
  T extends { id: string; name: string; code: string; isDefault?: boolean },
>(
  zones: T[],
  city?: string | null,
  preferredZoneCode?: string | null
): T | undefined {
  if (!zones.length) return undefined;

  if (preferredZoneCode) {
    const exactCode = zones.find(
      (z) => z.code.toUpperCase() === preferredZoneCode.trim().toUpperCase()
    );
    if (exactCode) return exactCode;
  }

  const normalizedCity = (city ?? "").trim().toLowerCase();
  if (normalizedCity) {
    const customCityZone = zones.find(
      (z) =>
        z.code.toLowerCase() === normalizedCity ||
        z.name.toLowerCase() === normalizedCity
    );
    if (customCityZone) return customCityZone;

    const inferredCode = inferZoneCodeFromCity(city);
    const inferredZone = zones.find(
      (z) => z.code.toUpperCase() === inferredCode
    );
    if (inferredZone) return inferredZone;
  }

  return (
    zones.find((z) => z.isDefault) ??
    zones.find((z) => z.code === "INSIDE_DHAKA") ??
    zones[0]
  );
}

export function formatWeight(grams: number): string {
  if (!Number.isFinite(grams) || grams <= 0) return "0 g";
  if (grams < 1000) return `${Math.round(grams)} g`;
  return `${Number((grams / 1000).toFixed(2))} kg`;
}

export interface WeightShippingInput {
  baseFee: number;
  freeShippingMin?: number | null;
  netOrderAmount: number;
  totalWeightGrams: number;
  baseWeightGrams: number;
  weightStepGrams: number;
  extraWeightFee: number;
  maxWeightGrams?: number | null;
}

export interface WeightShippingResult {
  baseShippingFee: number;
  weightSurcharge: number;
  shippingFee: number;
  extraWeightGrams: number;
  extraSteps: number;
  isFreeShipping: boolean;
  exceededMaxWeight: boolean;
}

/**
 * Computes delivery fee from a shipping method's base rate and weight slabs.
 * Up to `baseWeightGrams` is covered by `baseFee`; each `weightStepGrams` above
 * that threshold adds `extraWeightFee`.
 */
export function calculateWeightShippingFee(
  input: WeightShippingInput
): WeightShippingResult {
  const totalWeight = Math.max(0, Math.round(input.totalWeightGrams));
  const baseWeight = Math.max(0, Math.round(input.baseWeightGrams));
  const stepGrams = Math.max(1, Math.round(input.weightStepGrams || 1000));
  const baseFee = Math.max(0, Number(input.baseFee) || 0);
  const extraFee = Math.max(0, Number(input.extraWeightFee) || 0);

  const exceededMaxWeight =
    input.maxWeightGrams != null &&
    input.maxWeightGrams > 0 &&
    totalWeight > input.maxWeightGrams;

  const isFreeShipping =
    input.freeShippingMin != null &&
    input.netOrderAmount >= Number(input.freeShippingMin);

  if (isFreeShipping) {
    return {
      baseShippingFee: 0,
      weightSurcharge: 0,
      shippingFee: 0,
      extraWeightGrams: Math.max(0, totalWeight - baseWeight),
      extraSteps: 0,
      isFreeShipping: true,
      exceededMaxWeight,
    };
  }

  const extraWeightGrams = Math.max(0, totalWeight - baseWeight);
  const extraSteps =
    extraWeightGrams > 0 && extraFee > 0
      ? Math.ceil(extraWeightGrams / stepGrams)
      : 0;
  const weightSurcharge = Math.round(extraSteps * extraFee * 100) / 100;
  const baseShippingFee = Math.round(baseFee * 100) / 100;
  const shippingFee = Math.round((baseShippingFee + weightSurcharge) * 100) / 100;

  return {
    baseShippingFee,
    weightSurcharge,
    shippingFee,
    extraWeightGrams,
    extraSteps,
    isFreeShipping: false,
    exceededMaxWeight,
  };
}
