/**
 * Central switch for payment gateway behaviour.
 *
 * PAYMENT_MODE = "sandbox" (default) | "live"
 *
 *  - "sandbox"  -> Never charges real money.
 *                  * If real sandbox credentials exist for a provider, its real
 *                    sandbox API is called.
 *                  * If credentials are missing, the built-in local simulator
 *                    (`/payment/sandbox`) is used so checkout keeps working.
 *  - "live"     -> Only real production APIs. Missing credentials = hard error.
 *
 * Read `docs/PAYMENT-GATEWAY-INTEGRATION.md` before flipping this to "live".
 */
export type PaymentMode = "sandbox" | "live";

export function getPaymentMode(): PaymentMode {
  const raw = (process.env.PAYMENT_MODE ?? "").trim().toLowerCase();
  return raw === "live" ? "live" : "sandbox";
}

export function isSandboxMode(): boolean {
  return getPaymentMode() === "sandbox";
}

export type SandboxProvider = "BKASH" | "SSLCOMMERZ" | "NAGAD";

const CREDENTIAL_REQUIREMENTS: Record<SandboxProvider, string[]> = {
  BKASH: [
    "BKASH_BASE_URL",
    "BKASH_APP_KEY",
    "BKASH_APP_SECRET",
    "BKASH_USERNAME",
    "BKASH_PASSWORD",
  ],
  SSLCOMMERZ: ["SSLCOMMERZ_STORE_ID", "SSLCOMMERZ_STORE_PASSWORD"],
  NAGAD: [
    "NAGAD_BASE_URL",
    "NAGAD_MERCHANT_ID",
    "NAGAD_PUBLIC_KEY",
    "NAGAD_PRIVATE_KEY",
  ],
};

/** True when every env var needed to talk to the provider actually exists. */
export function hasProviderCredentials(provider: string): boolean {
  const required = CREDENTIAL_REQUIREMENTS[provider as SandboxProvider];
  if (!required) return false;
  return required.every((key) => {
    const value = process.env[key];
    return typeof value === "string" && value.trim().length > 0;
  });
}

/** Which env vars are still missing for a provider (used by the admin UI / docs). */
export function missingProviderCredentials(provider: string): string[] {
  const required = CREDENTIAL_REQUIREMENTS[provider as SandboxProvider];
  if (!required) return [];
  return required.filter((key) => {
    const value = process.env[key];
    return !(typeof value === "string" && value.trim().length > 0);
  });
}

/**
 * Providers that currently run through the local simulator instead of a real
 * API. Safe to expose to the browser: they only prove that no real charge will
 * happen, no secrets are leaked.
 */
export function simulatedProviders(
  mode: PaymentMode = getPaymentMode()
): SandboxProvider[] {
  if (mode !== "sandbox") return [];
  return (Object.keys(CREDENTIAL_REQUIREMENTS) as SandboxProvider[]).filter(
    (provider) => !hasProviderCredentials(provider)
  );
}
