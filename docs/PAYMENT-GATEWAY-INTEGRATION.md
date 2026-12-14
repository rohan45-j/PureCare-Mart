# Payment Gateway Integration Guide

How payments work in this store today (sandbox), and exactly what to change when
the real gateway credentials arrive.

---

## 1. TL;DR — what is running right now

| Piece | State |
| --- | --- |
| COD | Works fully, no gateway involved |
| bKash / Nagad / SSLCommerz | **Sandbox mode** — redirected to the built-in simulator, **no real money** |
| Gateway mode | Controlled by **Admin → Payments → Gateway Mode** (falls back to `PAYMENT_MODE` env) |
| Real API code | Already written for all three providers, waiting for credentials |

So: you can place orders, get redirected to a payment screen, pay (simulated),
and see the order marked `PAID`. Nothing to configure today.

When you get real credentials, you **do not rewrite any page**. You add env vars
and switch the mode. Details below.

> **বাংলা সারসংক্ষেপ:** এখন সব অনলাইন পেমেন্ট "Sandbox" মোডে চলে — টাকা কাটে না,
> একটি টেস্ট পেমেন্ট পেজে যায়, সেখানে "Pay Now" চাপলে অর্ডার Paid হয়ে যায়।
> আসল API পেলে শুধু `.env`-এ credentials বসিয়ে Admin → Payments থেকে mode
> **Live** করলেই আসল গেটওয়ে চালু হয়ে যাবে। কোড বদলাতে হবে না।

---

## 2. Architecture

```
Checkout (/checkout)
   │  POST /api/checkout/place-order
   ▼
order.service.placeOrder()
   │  paymentMethod !== COD
   ▼
payment-config.service.getEffectivePaymentMode()   ← admin setting → env → "sandbox"
   ▼
lib/payments/gateway.getPaymentGateway(method, mode)
   │
   ├─ mode = "live"                                   → real API only
   ├─ mode = "sandbox" + credentials present          → provider's real SANDBOX API
   └─ mode = "sandbox" + credentials missing          → SandboxGatewayAdapter
                                                            │
                                                            ▼
                                            /payment/sandbox?orderNumber=…&provider=…&amount=…
                                                            │  "Pay Now"
                                                            ▼
                                    /api/payments/sandbox/callback?status=success
                                                            ▼
                                    verifyAndSettleGatewayPayment() → Payment = PAID
                                                            ▼
                                              /order-success/[orderNumber]
```

Real-provider callbacks are already in place and **unchanged**:

| Provider | Callback URL |
| --- | --- |
| bKash | `/api/payments/bkash/callback` |
| Nagad | `/api/payments/nagad/callback` |
| SSLCommerz | `/api/payments/sslcommerz/callback` (GET + POST/IPN) |
| Sandbox simulator | `/api/payments/sandbox/callback` |

### Files that matter

| File | Role |
| --- | --- |
| `src/lib/payments/mode.ts` | Mode resolution helpers + credential requirements |
| `src/lib/payments/gateway.ts` | The adapters (COD, bKash, SSLCommerz, Nagad, Sandbox) |
| `src/services/payment-config.service.ts` | Reads admin setting, falls back to env |
| `src/services/order.service.ts` | `placeOrder()` initiate, `verifyAndSettleGatewayPayment()` verify |
| `src/app/(storefront)/payment/sandbox/page.tsx` | Simulated hosted-checkout screen |
| `src/app/api/payments/sandbox/callback/route.ts` | Simulated callback (sandbox-only) |
| `src/app/(storefront)/checkout/page.tsx` | Sandbox badge + `?paymentError=` handling |
| `src/app/admin/(dashboard)/payments/page.tsx` | Gateway mode toggle + transaction list |

---

## 3. Environment variables

All of these are **server-side only** (never prefix with `NEXT_PUBLIC_`).

```env
# "sandbox" (default) or "live"
PAYMENT_MODE="sandbox"

# bKash Tokenized Checkout
BKASH_BASE_URL="https://tokenized.sandbox.bka.sh/v1.2.0-beta"
BKASH_APP_KEY=""
BKASH_APP_SECRET=""
BKASH_USERNAME=""
BKASH_PASSWORD=""

# SSLCommerz
SSLCOMMERZ_BASE_URL="https://sandbox.sslcommerz.com"
SSLCOMMERZ_STORE_ID=""
SSLCOMMERZ_STORE_PASSWORD=""

# Nagad
NAGAD_BASE_URL="http://sandbox.mynagad.com:10080/remote-payment-gateway-1.0"
NAGAD_MERCHANT_ID=""
NAGAD_PUBLIC_KEY=""
NAGAD_PRIVATE_KEY=""

# Must be the public HTTPS origin in production (used for callbacks)
NEXT_PUBLIC_APP_URL="https://your-domain.com"
```

**Rule of thumb:** a provider is considered "configured" only when *every* var
in its group is non-empty. If one is missing, sandbox mode quietly uses the
simulator instead of failing checkout.

`NEXT_PUBLIC_APP_URL` is critical: it is what the gateway calls back to. If it
points to `localhost` in production, no callback ever arrives and orders stay
`UNPAID`.

---

## 4. How the simulation decides

```
mode === "live"                                  → real adapter (throws if unconfigured)
mode === "sandbox" && credentials complete       → real adapter against sandbox URLs
mode === "sandbox" && credentials incomplete     → SandboxGatewayAdapter
```

Safety rails already built in:

- Simulated payments get `providerPaymentId = sandbox_<PROVIDER>_<orderNumber>`.
- `/api/payments/sandbox/callback` refuses to run unless the effective mode is
  `sandbox`, and refuses orders whose payment id does not start with `sandbox_`.
  So it can never mark a real pending payment as paid.
- `SandboxGatewayAdapter.verify()` returns `verified: false` if the mode is not
  `sandbox`.
- Turning mode to `live` makes the simulator unreachable.

Every simulated transaction is still written to the `Payment` table, so it shows
up in **Admin → Payments** with its `sandbox_…` reference.

---

## 5. Testing checklist (do this now, before credentials)

1. Add products to cart → **Checkout**.
2. Confirm the header shows the amber **Sandbox / Test Mode** chip.
3. Each online method card shows a small **TEST** badge.
4. Choose bKash → **Confirm Order** → you land on `/payment/sandbox`.
5. **Pay Now (Simulated)** → redirected to `/order-success/…`.
6. Admin → Payments shows a `PAID` row with the sandbox reference.
7. Repeat and press **Cancel payment** → back on `/checkout` with an error
   toast, order still `PENDING` / `UNPAID`.
8. Choose COD → order completes with no redirect at all.

---

## 6. Going live — step by step

### Step 1 — Get credentials

**bKash (Tokenized Checkout)**

- Apply as a merchant at <https://merchant.bkash.com> / bKash PGW onboarding.
- You receive `app_key`, `app_secret`, `username`, `password` (sandbox first,
  then production).
- Sandbox base URL: `https://tokenized.sandbox.bka.sh/v1.2.0-beta`
- Production base URL: `https://tokenized.pay.bka.sh/v1.2.0-beta`
- Ask them to whitelist your server IP.

**SSLCommerz**

- Register at <https://developer.sslcommerz.com> → create a sandbox store, then a
  production store.
- You receive `store_id` and `store_password` for each.
- Sandbox: `https://sandbox.sslcommerz.com` — Production: `https://securepay.sslcommerz.com`
- Enable **IPN** in the merchant panel and point it at
  `https://your-domain.com/api/payments/sslcommerz/callback`.

**Nagad**

- Merchant onboarding via Nagad (or your aggregator) provides `merchant_id`,
  a **PGP public key**, and **your merchant private key**.
- ⚠️ **Known gap:** the Nagad adapter in `gateway.ts` is a scaffold — Nagad
  requires RSA-signed payloads/headers (signature of the sensitive data with
  your private key, verification with Nagad's public key). Add that signing
  before using Nagad live. bKash and SSLCommerz need no such change.

### Step 2 — Put the values in `.env` (or your host's env panel)

Start with the **sandbox** base URLs and the provider **sandbox** keys. Restart
the app so the server picks up the new env.

### Step 3 — Verify against the provider sandbox

Mode is already `sandbox`, so once real sandbox credentials exist the simulator
is bypassed automatically. Place a test order and confirm you are redirected to
the provider's own hosted page (bKash/SSLCommerz branding), then confirm the
callback flips the order to `PAID`.

If it still goes to `/payment/sandbox`, exactly one env var is empty.

### Step 4 — Switch to production

1. Replace the base URLs with production URLs and the keys with production keys.
2. Set `NEXT_PUBLIC_APP_URL` to the public **HTTPS** origin.
3. Switch the mode:
   - **Admin → Payments → Gateway Mode → Live Production → Save**, or
   - set `PAYMENT_MODE="live"` and restart.
   - The admin setting wins; keep both in sync to avoid confusion.
4. Place one real order for a small amount, verify the callback, then refund
   from the provider panel.

### Step 5 — Post-go-live checks

- [ ] `https` only; providers reject `http` callbacks
- [ ] `NEXT_PUBLIC_APP_URL` is the public domain, not localhost
- [ ] IPN/webhook URL configured in each provider panel
- [ ] Server IP whitelisted with bKash
- [ ] Order appears `PAID` in Admin → Payments with a real transaction id
- [ ] Customer gets the payment confirmation email
- [ ] Cancelled payment leaves the order `PENDING`, not `PAID`
- [ ] Amount tampering test: change the cart total client-side → server rejects
      (amounts are always recomputed server-side from the DB)

---

## 7. What to change if a provider changes its API

Everything provider-specific lives in `src/lib/payments/gateway.ts`. Each
provider is a class with two methods:

```ts
class XGatewayAdapter implements PaymentGatewayAdapter {
  async initiate(input: PaymentInitiateInput): Promise<PaymentInitiateResult>;
  async verify(input: PaymentVerifyInput): Promise<PaymentVerifyResult>;
}
```

- `initiate` → return `{ provider, redirectUrl, providerPaymentId, rawPayload }`.
  `redirectUrl` is what the browser is sent to.
- `verify` → return `{ verified, providerTrxId, rawPayload }`. `verified: true`
  is the **only** thing that marks an order paid.
- Never trust callback query params alone: always call the provider's
  validation endpoint (that is what `verify()` does — bKash `execute`,
  SSLCommerz `validationserverAPI`, Nagad `verify/payment`).

### Adding a brand-new provider (e.g. Stripe, EPS, PortWallet)

1. `prisma/schema.prisma` → add the value to `enum PaymentMethod`, run a migration.
2. Implement `NewProviderAdapter` in `gateway.ts` (`initiate` + `verify`).
3. Register it in `getPaymentGateway()`.
4. Add its env var group in `src/lib/payments/mode.ts`
   (`CREDENTIAL_REQUIREMENTS`) so sandbox fallback works.
5. Create `src/app/api/payments/<provider>/callback/route.ts` (copy an existing
   one; it is ~30 lines: validate params → `verifyAndSettleGatewayPayment`).
6. Add the card to the `payment cards` array in
   `src/app/(storefront)/checkout/page.tsx` (logo in `public/payments/`).
7. Add the enum value to `src/lib/validators/commerce.ts`.

No other file needs to know about it.

### Changing a logo / adding a wallet

Drop the official SVG into `public/payments/` and point the card's `logo` field
at it. SVG is loaded through a plain `<img>` (Next/Image blocks SVG by default).

---

## 8. Data model

`Payment` (see `prisma/schema.prisma`):

| Field | Meaning |
| --- | --- |
| `provider` | `COD`, `BKASH`, `SSLCOMMERZ`, `NAGAD` |
| `providerPaymentId` | bKash `paymentID`, SSLCommerz `sessionkey`, sandbox `sandbox_…` |
| `providerTrxId` | Real transaction id shown to the customer |
| `amount` | Snapshot of the total charged (server-calculated) |
| `status` | `PENDING` → `PAID` / `FAILED` / `REFUNDED` |
| `verifiedAt` | When `verify()` succeeded |

`Order.paymentStatus` mirrors `Payment.status` and is what the storefront and
admin order screens read.

Refunds are **not** automatic: use the provider dashboard, then mark the payment
`REFUNDED` in Admin → Payments.

---

## 9. Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| Redirected to `/payment/sandbox` in sandbox | One or more credential vars empty | Fill the whole group in `mode.ts` |
| "credentials are not configured on the server" | Mode is `live` but keys missing | Add keys, or switch back to sandbox |
| Callback never arrives | `NEXT_PUBLIC_APP_URL` is localhost / not HTTPS / not public | Set the real domain |
| `?paymentError=verification_failed` | Amount mismatch or provider says not VALID | Check currency/amount, re-run the payment |
| `?paymentError=not_simulated` | Tried to settle a non-simulated payment via sandbox callback | Use the real provider callback |
| `?paymentError=sandbox_disabled` | Sandbox callback hit while mode is `live` | Expected; ignore |
| Order stuck `PENDING` after paying | Verify failed; callback blocked | Check provider logs, then mark paid manually in Admin |
| Sandbox chip visible but mode saved as Live | Admin setting cached up to 60 s | Wait, or re-save settings to bust the cache |

---

## 10. Rollback

Any time something looks wrong in production:

1. Admin → Payments → Gateway Mode → **Test / Sandbox** → Save (or
   `PAYMENT_MODE="sandbox"` + restart).
2. Online methods immediately return to the simulator; **COD keeps working**
   either way, so the store can always take orders.

No data migration is needed in either direction — the `Payment` table already
distinguishes simulated payments by their `sandbox_…` reference.

---

## 11. Security notes

- Card/wallet credentials never touch this app: providers host the payment page.
- No PAN, CVV, or bKash PIN is stored anywhere.
- Amounts are recomputed from the database at order time; client-supplied totals
  are ignored.
- Callback handlers are idempotent: a `PAID` payment short-circuits before any
  double-settlement.
- Simulated callbacks are hard-disabled in live mode and only accept
  `sandbox_` payment ids.
