export interface SendEmailPayload {
  to: string;
  subject: string;
  html: string;
}

export async function sendEmail(payload: SendEmailPayload): Promise<void> {
  const provider = process.env.EMAIL_PROVIDER ?? "console";
  const from = process.env.EMAIL_FROM ?? "no-reply@example.com";

  if (provider === "resend" && process.env.RESEND_API_KEY) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: payload.to,
        subject: payload.subject,
        html: payload.html,
      }),
    });

    if (!res.ok) {
      const errorText = await res.text();
      console.error("[EMAIL_RESEND_ERROR]", errorText);
    }
    return;
  }

  if (process.env.NODE_ENV !== "test") {
    console.info(
      `[EMAIL:${provider}] To=${payload.to} Subject="${payload.subject}"`
    );
  }
}

export async function sendOrderConfirmationEmail(params: {
  to?: string | null;
  orderNumber: string;
  customerName: string;
  totalAmount: number;
  paymentMethod: string;
}) {
  if (!params.to) return;

  await sendEmail({
    to: params.to,
    subject: `Order Confirmed — ${params.orderNumber}`,
    html: `
      <h2>Thank you for your order, ${params.customerName}!</h2>
      <p>Your order <strong>${params.orderNumber}</strong> has been received.</p>
      <p>Payment Method: <strong>${params.paymentMethod}</strong></p>
      <p>Total Amount: <strong>৳${params.totalAmount.toFixed(2)}</strong></p>
    `,
  });
}

export async function sendOrderStatusUpdateEmail(params: {
  to?: string | null;
  orderNumber: string;
  customerName: string;
  orderStatus: string;
  trackingNumber?: string | null;
  note?: string | null;
}) {
  if (!params.to) return;

  await sendEmail({
    to: params.to,
    subject: `Order ${params.orderNumber} Status: ${params.orderStatus}`,
    html: `
      <h2>Order Update for ${params.customerName}</h2>
      <p>Your order <strong>${params.orderNumber}</strong> is now <strong>${params.orderStatus}</strong>.</p>
      ${params.trackingNumber ? `<p>Tracking Number: <strong>${params.trackingNumber}</strong></p>` : ""}
      ${params.note ? `<p>Note: ${params.note}</p>` : ""}
    `,
  });
}

export async function sendPaymentConfirmationEmail(params: {
  to?: string | null;
  orderNumber: string;
  customerName: string;
  amount: number;
  provider: string;
  providerTrxId?: string | null;
}) {
  if (!params.to) return;

  await sendEmail({
    to: params.to,
    subject: `Payment Received — ${params.orderNumber}`,
    html: `
      <h2>Payment Confirmation</h2>
      <p>Hello ${params.customerName}, we received your payment of <strong>৳${params.amount.toFixed(2)}</strong> via <strong>${params.provider}</strong> for order <strong>${params.orderNumber}</strong>.</p>
      ${params.providerTrxId ? `<p>Transaction ID: <strong>${params.providerTrxId}</strong></p>` : ""}
    `,
  });
}

export async function sendPasswordResetEmail(params: {
  to: string;
  resetUrl: string;
}) {
  await sendEmail({
    to: params.to,
    subject: "Reset Your Account Password",
    html: `
      <h2>Password Reset Request</h2>
      <p>Click the link below to reset your password (valid for 30 minutes):</p>
      <p><a href="${params.resetUrl}">${params.resetUrl}</a></p>
      <p>If you did not request this, you can safely ignore this email.</p>
    `,
  });
}
