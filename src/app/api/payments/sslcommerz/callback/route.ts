import { NextRequest, NextResponse } from "next/server";
import { PaymentMethod } from "@prisma/client";
import { verifyAndSettleGatewayPayment } from "@/services/order.service";

async function handleSslcommerzCallback(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? request.nextUrl.origin;

  let orderNumber = sp.get("orderNumber") || sp.get("tran_id");
  let valId = sp.get("val_id");
  let status = sp.get("status");

  if (request.method === "POST") {
    const form = await request.formData().catch(() => null);
    if (form) {
      orderNumber = orderNumber || String(form.get("tran_id") ?? "");
      valId = valId || String(form.get("val_id") ?? "");
      status = status || String(form.get("status") ?? "");
    }
  }

  if (!orderNumber || (status !== "success" && status !== "VALID")) {
    return NextResponse.redirect(`${baseUrl}/checkout?paymentError=cancelled`);
  }

  const res = await verifyAndSettleGatewayPayment({
    orderNumber,
    provider: PaymentMethod.SSLCOMMERZ,
    validationId: valId,
  });

  if (!res.ok) {
    return NextResponse.redirect(`${baseUrl}/checkout?paymentError=${res.reason}`);
  }

  return NextResponse.redirect(`${baseUrl}/order-success/${res.orderNumber}`);
}

export async function GET(request: NextRequest) {
  return handleSslcommerzCallback(request);
}

export async function POST(request: NextRequest) {
  return handleSslcommerzCallback(request);
}
