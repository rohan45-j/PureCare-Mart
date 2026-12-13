import { NextRequest, NextResponse } from "next/server";
import { PaymentMethod } from "@prisma/client";
import { verifyAndSettleGatewayPayment } from "@/services/order.service";

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const orderNumber = sp.get("orderNumber");
  const paymentID = sp.get("paymentID");
  const status = sp.get("status");

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? request.nextUrl.origin;

  if (!orderNumber || !paymentID || status !== "success") {
    return NextResponse.redirect(`${baseUrl}/checkout?paymentError=cancelled`);
  }

  const res = await verifyAndSettleGatewayPayment({
    orderNumber,
    provider: PaymentMethod.BKASH,
    providerPaymentId: paymentID,
  });

  if (!res.ok) {
    return NextResponse.redirect(`${baseUrl}/checkout?paymentError=${res.reason}`);
  }

  return NextResponse.redirect(`${baseUrl}/order-success/${res.orderNumber}`);
}
