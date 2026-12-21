# Mobile OTP Login & Live SMS Gateway Integration Guide

PureCare Mart uses a **single-step Mobile Number + OTP** login & auto-registration flow. Customers enter their Bangladesh mobile number (`01XXXXXXXXX`), receive a 6-digit OTP, and are automatically signed in (or automatically registered if they are new). Existing guest orders matching that phone number are also linked automatically.

---

## Architecture Overview

| Component | File | Purpose |
|---|---|---|
| **SMS Provider Adapter** | `src/lib/sms/otp-provider.ts` | Pluggable gateway dispatcher (`test` vs `live` mode), BD phone normalizer, and HMAC-signed OTP challenge verifier |
| **Send OTP API** | `src/app/api/auth/otp/send/route.ts` | Validates BD phone, rate-limits requests, calls `sendSmsOtp()`, and issues a 5-minute `HttpOnly` + JSON challenge token |
| **Verify OTP API** | `src/app/api/auth/otp/verify/route.ts` | Verifies OTP (single-use), auto-logs in or creates customer via `loginOrRegisterWithPhoneOtp()`, sets session cookie, and merges guest cart |
| **Auth Service** | `src/services/auth.service.ts` | `loginOrRegisterWithPhoneOtp()` handles existing customers, guest-order linking, and first-time auto-registration |
| **Login / Signup UI** | `src/components/storefront/PhoneOtpAuthCard.tsx` | Unified `/login` (and `/signup`) UI with auto-fill demo helper in `test` mode |

---

## 1. Current Mode: Test Mode (Default)

By default (`SMS_OTP_MODE="test"` or unset):
- No paid SMS balance or external API key is needed.
- OTP codes are logged to the server console (`[SMS_OTP_TEST] To: 017XXXXXXXX | OTP: 123456`).
- `/api/auth/otp/send` returns `testOtpPreview` so the Login screen shows a **Test Mode OTP** helper badge with a 1-click **"Fill & Login"** button for easy QA and client demos.

---

## 2. How to Switch to Live SMS OTP API (Production)

You can switch to any live SMS gateway **without touching frontend or auth code** by setting environment variables in `.env` (local) and **Vercel → Project Settings → Environment Variables** (live):

```env
SMS_OTP_MODE="live"
SMS_OTP_PROVIDER="bulksmsbd"   # Options: bulksmsbd | greenweb | sslwireless | custom_http
SMS_API_URL="https://bulksmsbd.net/api/smsapi"
SMS_API_KEY="YOUR_LIVE_API_KEY"
SMS_SENDER_ID="YOUR_SENDER_ID"
```

When `SMS_OTP_MODE="live"`:
- `testOtpPreview` is **never** sent in API responses or shown in the browser.
- Real SMS requests are dispatched through the selected provider adapter in `src/lib/sms/otp-provider.ts`.

---

## 3. Built-in Provider Configurations

### Option A: BulkSMSBD (`SMS_OTP_PROVIDER="bulksmsbd"`)
```env
SMS_OTP_MODE="live"
SMS_OTP_PROVIDER="bulksmsbd"
SMS_API_URL="https://bulksmsbd.net/api/smsapi"
SMS_API_KEY="your-bulksmsbd-api-key"
SMS_SENDER_ID="880961761XXXX"
```
Sends `GET` request with query params: `api_key`, `type=text`, `number=8801XXXXXXXXX`, `senderid`, `message`.

### Option B: GreenWeb / Elitbuzz (`SMS_OTP_PROVIDER="greenweb"`)
```env
SMS_OTP_MODE="live"
SMS_OTP_PROVIDER="greenweb"
SMS_API_URL="https://api.greenweb.com.bd/api.php"
SMS_API_KEY="your-greenweb-token"
```
Sends `POST` (`application/x-www-form-urlencoded`) with: `token`, `to=01XXXXXXXXX`, `message`.

### Option C: SSL Wireless (`SMS_OTP_PROVIDER="sslwireless"`)
```env
SMS_OTP_MODE="live"
SMS_OTP_PROVIDER="sslwireless"
SMS_API_URL="https://smsplus.sslwireless.com/api/v3/send-sms"
SMS_API_KEY="your-ssl-api-token"
SMS_SENDER_ID="YOUR_MASKING_SID"
```
Sends `POST` JSON with: `api_token`, `sid`, `msisdn=8801XXXXXXXXX`, `sms`, `csms_id`.

### Option D: Any Custom REST / HTTP SMS API (`SMS_OTP_PROVIDER="custom_http"`)
```env
SMS_OTP_MODE="live"
SMS_OTP_PROVIDER="custom_http"
SMS_API_URL="https://your-sms-provider.com/api/send"
SMS_API_KEY="your-bearer-or-api-key"
SMS_SENDER_ID="PureCare"
SMS_API_METHOD="POST"   # "POST" (JSON) or "GET" (query string)
```
- `POST` sends JSON body: `{ phone: "8801...", localPhone: "01...", otp: "123456", senderId, message }` with `Authorization: Bearer <SMS_API_KEY>` and `x-api-key: <SMS_API_KEY>` headers.
- `GET` sends query params: `api_key`, `senderid`, `to=8801...`, `message`.

---

## 4. Using a Provider With Custom Field Names

Open **`src/lib/sms/otp-provider.ts`** and edit **`sendViaCustomHttp`** (lines ~255–315) or add a new provider case inside **`sendSmsOtp()`** at the bottom of that file:

```ts
// Inside sendViaCustomHttp in src/lib/sms/otp-provider.ts:
body: JSON.stringify({
  recipient: `88${cleanPhone}`,
  sender: senderId,
  text: message,
}),
```
Nothing else in `/api/auth/otp/send`, `/api/auth/otp/verify`, `auth.service.ts`, or the React UI needs to change.

---

## 5. Security Controls Built In
- **Expiry:** Every OTP challenge expires after **5 minutes**.
- **Tamper-Proof:** Signed using `HMAC-SHA256` with `AUTH_SECRET` and strictly bound to the normalized phone number.
- **Single-Use:** Replaying a used OTP challenge nonce is rejected.
- **Rate Limiting:** Send & verify endpoints enforce IP and per-phone rate limits.
