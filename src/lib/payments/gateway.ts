import { PaymentMethod } from "@prisma/client";
import { BadRequestError } from "@/lib/utils/errors";
import {
  getPaymentMode,
  hasProviderCredentials,
  type PaymentMode,
  type SandboxProvider,
} from "@/lib/payments/mode";

export interface PaymentInitiateInput {
  orderNumber: string;
  amount: number;
  customerName: string;
  customerPhone: string;
  customerEmail?: string | null;
  shippingAddress: string;
  shippingCity: string;
  callbackBaseUrl: string;
}

export interface PaymentInitiateResult {
  provider: PaymentMethod;
  redirectUrl?: string;
  providerPaymentId?: string;
  rawPayload?: Record<string, unknown>;
}

export interface PaymentVerifyInput {
  providerPaymentId?: string | null;
  validationId?: string | null;
  expectedAmount: number;
}

export interface PaymentVerifyResult {
  verified: boolean;
  providerTrxId?: string;
  rawPayload?: Record<string, unknown>;
}

export interface PaymentGatewayAdapter {
  initiate(input: PaymentInitiateInput): Promise<PaymentInitiateResult>;
  verify(input: PaymentVerifyInput): Promise<PaymentVerifyResult>;
}

class CodGatewayAdapter implements PaymentGatewayAdapter {
  async initiate(input: PaymentInitiateInput): Promise<PaymentInitiateResult> {
    return {
      provider: PaymentMethod.COD,
      rawPayload: { mode: "COD", orderNumber: input.orderNumber },
    };
  }

  async verify(): Promise<PaymentVerifyResult> {
    // COD is settled manually upon delivery; never auto-verified via callback
    return { verified: false };
  }
}

class BkashGatewayAdapter implements PaymentGatewayAdapter {
  private getConfig() {
    return {
      baseUrl: process.env.BKASH_BASE_URL,
      appKey: process.env.BKASH_APP_KEY,
      appSecret: process.env.BKASH_APP_SECRET,
      username: process.env.BKASH_USERNAME,
      password: process.env.BKASH_PASSWORD,
    };
  }

  async initiate(input: PaymentInitiateInput): Promise<PaymentInitiateResult> {
    const cfg = this.getConfig();
    if (!cfg.baseUrl || !cfg.appKey || !cfg.appSecret) {
      throw new BadRequestError(
        "bKash sandbox/live credentials are not configured on the server"
      );
    }

    const grantRes = await fetch(`${cfg.baseUrl}/tokenized/checkout/token/grant`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        username: cfg.username ?? "",
        password: cfg.password ?? "",
      },
      body: JSON.stringify({
        app_key: cfg.appKey,
        app_secret: cfg.appSecret,
      }),
    });

    if (!grantRes.ok) {
      throw new BadRequestError("Unable to initialize bKash token session");
    }

    const grantJson = (await grantRes.json()) as { id_token?: string };
    if (!grantJson.id_token) {
      throw new BadRequestError("bKash grant token missing in response");
    }

    const callbackUrl = `${input.callbackBaseUrl}/api/payments/bkash/callback?orderNumber=${encodeURIComponent(
      input.orderNumber
    )}`;

    const createRes = await fetch(`${cfg.baseUrl}/tokenized/checkout/create`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: grantJson.id_token,
        "X-APP-Key": cfg.appKey,
      },
      body: JSON.stringify({
        mode: "0011",
        payerReference: input.customerPhone,
        callbackURL: callbackUrl,
        amount: input.amount.toFixed(2),
        currency: "BDT",
        intent: "sale",
        merchantInvoiceNumber: input.orderNumber,
      }),
    });

    const createJson = (await createRes.json()) as {
      paymentID?: string;
      bkashURL?: string;
      statusMessage?: string;
    };

    if (!createRes.ok || !createJson.bkashURL || !createJson.paymentID) {
      throw new BadRequestError(
        createJson.statusMessage ?? "Failed to initiate bKash payment"
      );
    }

    return {
      provider: PaymentMethod.BKASH,
      redirectUrl: createJson.bkashURL,
      providerPaymentId: createJson.paymentID,
      rawPayload: createJson as Record<string, unknown>,
    };
  }

  async verify(input: PaymentVerifyInput): Promise<PaymentVerifyResult> {
    const cfg = this.getConfig();
    if (!cfg.baseUrl || !cfg.appKey || !cfg.appSecret || !input.providerPaymentId) {
      return { verified: false };
    }

    const grantRes = await fetch(`${cfg.baseUrl}/tokenized/checkout/token/grant`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        username: cfg.username ?? "",
        password: cfg.password ?? "",
      },
      body: JSON.stringify({
        app_key: cfg.appKey,
        app_secret: cfg.appSecret,
      }),
    });

    const grantJson = (await grantRes.json()) as { id_token?: string };
    if (!grantJson.id_token) return { verified: false };

    const execRes = await fetch(`${cfg.baseUrl}/tokenized/checkout/execute`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: grantJson.id_token,
        "X-APP-Key": cfg.appKey,
      },
      body: JSON.stringify({ paymentID: input.providerPaymentId }),
    });

    const execJson = (await execRes.json()) as {
      transactionStatus?: string;
      trxID?: string;
      amount?: string;
    };

    const amountMatches =
      execJson.amount === undefined ||
      Math.abs(Number(execJson.amount) - input.expectedAmount) < 0.01;

    return {
      verified: execJson.transactionStatus === "Completed" && amountMatches,
      providerTrxId: execJson.trxID,
      rawPayload: execJson as Record<string, unknown>,
    };
  }
}

class SslcommerzGatewayAdapter implements PaymentGatewayAdapter {
  private getConfig() {
    return {
      baseUrl:
        process.env.SSLCOMMERZ_BASE_URL || "https://sandbox.sslcommerz.com",
      storeId: process.env.SSLCOMMERZ_STORE_ID,
      storePasswd: process.env.SSLCOMMERZ_STORE_PASSWORD,
    };
  }

  async initiate(input: PaymentInitiateInput): Promise<PaymentInitiateResult> {
    const cfg = this.getConfig();
    if (!cfg.storeId || !cfg.storePasswd) {
      throw new BadRequestError(
        "SSLCommerz sandbox/live credentials are not configured on the server"
      );
    }

    const params = new URLSearchParams({
      store_id: cfg.storeId,
      store_passwd: cfg.storePasswd,
      total_amount: input.amount.toFixed(2),
      currency: "BDT",
      tran_id: input.orderNumber,
      success_url: `${input.callbackBaseUrl}/api/payments/sslcommerz/callback?status=success&orderNumber=${encodeURIComponent(
        input.orderNumber
      )}`,
      fail_url: `${input.callbackBaseUrl}/api/payments/sslcommerz/callback?status=fail&orderNumber=${encodeURIComponent(
        input.orderNumber
      )}`,
      cancel_url: `${input.callbackBaseUrl}/api/payments/sslcommerz/callback?status=cancel&orderNumber=${encodeURIComponent(
        input.orderNumber
      )}`,
      ipn_url: `${input.callbackBaseUrl}/api/payments/sslcommerz/callback`,
      cus_name: input.customerName,
      cus_email: input.customerEmail || "customer@example.com",
      cus_add1: input.shippingAddress,
      cus_city: input.shippingCity,
      cus_country: "Bangladesh",
      cus_phone: input.customerPhone,
      shipping_method: "Courier",
      product_name: `Order ${input.orderNumber}`,
      product_category: "Consumer Goods",
      product_profile: "general",
    });

    const res = await fetch(`${cfg.baseUrl}/gwprocess/v4/api.php`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: params.toString(),
    });

    const json = (await res.json()) as {
      status?: string;
      GatewayPageURL?: string;
      sessionkey?: string;
      failedreason?: string;
    };

    if (!res.ok || json.status !== "SUCCESS" || !json.GatewayPageURL) {
      throw new BadRequestError(
        json.failedreason || "Failed to initialize SSLCommerz session"
      );
    }

    return {
      provider: PaymentMethod.SSLCOMMERZ,
      redirectUrl: json.GatewayPageURL,
      providerPaymentId: json.sessionkey,
      rawPayload: json as Record<string, unknown>,
    };
  }

  async verify(input: PaymentVerifyInput): Promise<PaymentVerifyResult> {
    const cfg = this.getConfig();
    if (!cfg.storeId || !cfg.storePasswd || !input.validationId) {
      return { verified: false };
    }

    const qs = new URLSearchParams({
      val_id: input.validationId,
      store_id: cfg.storeId,
      store_passwd: cfg.storePasswd,
      format: "json",
    });

    const res = await fetch(
      `${cfg.baseUrl}/validator/api/validationserverAPI.php?${qs.toString()}`
    );
    const json = (await res.json()) as {
      status?: string;
      bank_tran_id?: string;
      amount?: string;
    };

    const validStatus = json.status === "VALID" || json.status === "VALIDATED";
    const amountMatches =
      json.amount !== undefined &&
      Math.abs(Number(json.amount) - input.expectedAmount) < 0.01;

    return {
      verified: validStatus && amountMatches,
      providerTrxId: json.bank_tran_id,
      rawPayload: json as Record<string, unknown>,
    };
  }
}

class NagadGatewayAdapter implements PaymentGatewayAdapter {
  private getConfig() {
    return {
      baseUrl: process.env.NAGAD_BASE_URL,
      merchantId: process.env.NAGAD_MERCHANT_ID,
      publicKey: process.env.NAGAD_PUBLIC_KEY,
      privateKey: process.env.NAGAD_PRIVATE_KEY,
    };
  }

  async initiate(input: PaymentInitiateInput): Promise<PaymentInitiateResult> {
    const cfg = this.getConfig();
    if (!cfg.baseUrl || !cfg.merchantId || !cfg.publicKey || !cfg.privateKey) {
      throw new BadRequestError(
        "Nagad sandbox/live merchant credentials are not configured on the server"
      );
    }

    const res = await fetch(
      `${cfg.baseUrl}/api/dfs/check-out/initialize/${cfg.merchantId}/${input.orderNumber}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: input.orderNumber,
          amount: input.amount.toFixed(2),
          callbackUrl: `${input.callbackBaseUrl}/api/payments/nagad/callback?orderNumber=${encodeURIComponent(
            input.orderNumber
          )}`,
        }),
      }
    );

    const json = (await res.json()) as {
      callBackUrl?: string;
      paymentReferenceId?: string;
      message?: string;
    };

    if (!res.ok || !json.callBackUrl) {
      throw new BadRequestError(
        json.message || "Failed to initialize Nagad payment"
      );
    }

    return {
      provider: PaymentMethod.NAGAD,
      redirectUrl: json.callBackUrl,
      providerPaymentId: json.paymentReferenceId,
      rawPayload: json as Record<string, unknown>,
    };
  }

  async verify(input: PaymentVerifyInput): Promise<PaymentVerifyResult> {
    const cfg = this.getConfig();
    if (!cfg.baseUrl || !input.providerPaymentId) {
      return { verified: false };
    }

    const res = await fetch(
      `${cfg.baseUrl}/api/dfs/verify/payment/${encodeURIComponent(
        input.providerPaymentId
      )}`
    );
    const json = (await res.json()) as {
      status?: string;
      issuerPaymentRefNo?: string;
      amount?: string;
    };

    const amountMatches =
      json.amount === undefined ||
      Math.abs(Number(json.amount) - input.expectedAmount) < 0.01;

    return {
      verified: json.status === "Success" && amountMatches,
      providerTrxId: json.issuerPaymentRefNo,
      rawPayload: json as Record<string, unknown>,
    };
  }
}

/**
 * Local stand-in for a hosted checkout page.
 *
 * Active when PAYMENT_MODE=sandbox and the provider has no API credentials.
 * It keeps the full flow testable: order placed -> redirect to /payment/sandbox
 * -> callback -> payment marked PAID. No real money ever moves.
 *
 * Remove nothing here when going live: add credentials and the real adapter
 * takes over automatically.
 */
class SandboxGatewayAdapter implements PaymentGatewayAdapter {
  constructor(
    private readonly provider: SandboxProvider,
    private readonly mode: PaymentMode
  ) {}

  async initiate(input: PaymentInitiateInput): Promise<PaymentInitiateResult> {
    if (this.mode !== "sandbox") {
      throw new BadRequestError(
        `${this.provider} credentials are not configured on the server`
      );
    }

    const params = new URLSearchParams({
      orderNumber: input.orderNumber,
      provider: this.provider,
      amount: input.amount.toFixed(2),
    });

    return {
      provider: this.provider as unknown as PaymentMethod,
      redirectUrl: `/payment/sandbox?${params.toString()}`,
      providerPaymentId: `sandbox_${this.provider}_${input.orderNumber}`,
      rawPayload: {
        mode: "SANDBOX_SIMULATOR",
        provider: this.provider,
        orderNumber: input.orderNumber,
      },
    };
  }

  async verify(input: PaymentVerifyInput): Promise<PaymentVerifyResult> {
    // Belt and braces: a simulated payment must never verify in live mode.
    if (this.mode !== "sandbox") return { verified: false };

    const providedId = input.providerPaymentId ?? "";
    if (providedId && !providedId.startsWith("sandbox_")) {
      return { verified: false };
    }

    return {
      verified: true,
      providerTrxId: providedId || `sandbox_trx_${Date.now()}`,
      rawPayload: {
        mode: "SANDBOX_SIMULATOR",
        verifiedAt: new Date().toISOString(),
      },
    };
  }
}

export function getPaymentGateway(
  method: PaymentMethod,
  mode: PaymentMode = getPaymentMode()
): PaymentGatewayAdapter {
  if (method !== PaymentMethod.COD && mode === "sandbox") {
    if (!hasProviderCredentials(method)) {
      return new SandboxGatewayAdapter(
        method as unknown as SandboxProvider,
        mode
      );
    }
  }

  switch (method) {
    case PaymentMethod.COD:
      return new CodGatewayAdapter();
    case PaymentMethod.BKASH:
      return new BkashGatewayAdapter();
    case PaymentMethod.SSLCOMMERZ:
      return new SslcommerzGatewayAdapter();
    case PaymentMethod.NAGAD:
      return new NagadGatewayAdapter();
    default:
      throw new BadRequestError(`Unsupported payment provider: ${method}`);
  }
}
