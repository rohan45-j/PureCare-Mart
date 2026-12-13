import { NextRequest, NextResponse } from "next/server";
import { PaymentMethod } from "@prisma/client";
import { verifyAndSettleGatewayPayment } from "@/services/order.service";

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const orderNumber = sp.get("orderNumber") || sp.get("order_id");
  const paymentRefId = sp.get("payment_ref_id");
  const status = sp.get("status");

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? request.nextUrl.origin;

  if (!orderNumber || !paymentRefId || status !== "Success") {
    return NextResponse.redirect(`${baseUrl}/checkout?paymentError=cancelled`);
  }

  const res = await verifyAndSettleGatewayPayment({
    orderNumber,
    provider: PaymentMethod.NAGAD,
    providerPaymentId: paymentRefId,
  });

  if (!res.ok) {
    return NextResponse.redirect(`${baseUrl}/checkout?paymentError=${res.reason}`);
  }

  return NextResponse.redirect(`${baseUrl}/order-success/${res.orderNumber}`);
}
