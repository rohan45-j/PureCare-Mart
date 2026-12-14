import { NextRequest, NextResponse } from "next/server";
import { PaymentMethod } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getEffectivePaymentMode } from "@/services/payment-config.service";
import { verifyAndSettleGatewayPayment } from "@/services/order.service";

const ALLOWED: PaymentMethod[] = [
  PaymentMethod.BKASH,
  PaymentMethod.SSLCOMMERZ,
  PaymentMethod.NAGAD,
];

/**
 * Callback for the local sandbox simulator (`/payment/sandbox`).
 *
 * This route must stay unreachable in live mode, and it only settles payments
 * that were actually created by the simulator (providerPaymentId starts with
 * "sandbox_"). Anything else is rejected so a real pending payment can never be
 * marked paid through this endpoint.
 */
export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? request.nextUrl.origin;

  const mode = await getEffectivePaymentMode();
  if (mode !== "sandbox") {
    return NextResponse.redirect(
      `${baseUrl}/checkout?paymentError=sandbox_disabled`
    );
  }

  const orderNumber = sp.get("orderNumber");
  const providerRaw = (sp.get("provider") ?? "").toUpperCase();
  const status = sp.get("status");

  const provider = ALLOWED.find((p) => p === providerRaw);

  if (!orderNumber || !provider || status !== "success") {
    return NextResponse.redirect(
      `${baseUrl}/checkout?paymentError=cancelled`
    );
  }

  const order = await prisma.order.findUnique({
    where: { orderNumber },
    select: { payments: { select: { provider: true, providerPaymentId: true } } },
  });

  const payment =
    order?.payments.find((p) => p.provider === provider) ?? order?.payments[0];

  if (!order || !payment?.providerPaymentId?.startsWith("sandbox_")) {
    return NextResponse.redirect(
      `${baseUrl}/checkout?paymentError=not_simulated`
    );
  }

  const res = await verifyAndSettleGatewayPayment({
    orderNumber,
    provider,
    providerPaymentId: payment.providerPaymentId,
  });

  if (!res.ok) {
    return NextResponse.redirect(`${baseUrl}/checkout?paymentError=${res.reason}`);
  }

  return NextResponse.redirect(`${baseUrl}/order-success/${res.orderNumber}`);
}
