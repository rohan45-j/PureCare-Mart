import { prisma } from "@/lib/db/prisma";
import { getPaymentMode, type PaymentMode } from "@/lib/payments/mode";

/**
 * The single source of truth for "are we charging real money right now?".
 *
 * Priority:
 *   1. Admin → Payments → Gateway Mode  (StoreSetting.paymentConfig.mode)
 *   2. PAYMENT_MODE env var
 *   3. Safe default: "sandbox"
 *
 * Reading the admin setting first means an operator can flip the store to live
 * from the dashboard without redeploying, while env still provides a fallback.
 */
export async function getEffectivePaymentMode(): Promise<PaymentMode> {
  try {
    const setting = await prisma.storeSetting.findUnique({
      where: { id: "default" },
      select: { paymentConfig: true },
    });

    const cfg = setting?.paymentConfig as { mode?: unknown } | null;
    if (cfg?.mode === "live" || cfg?.mode === "sandbox") {
      return cfg.mode;
    }
  } catch {
    // DB unavailable / settings table missing: fall back to env
  }

  return getPaymentMode();
}
