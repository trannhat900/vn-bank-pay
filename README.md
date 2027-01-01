# vn-bank-pay

Zero-dependency TypeScript helpers for **Vietnamese bank-transfer checkout**:

- Build and parse **VietQR** (NAPAS / EMVCo) payment codes, with CRC check.
- Verify **SePay** webhooks (API key or HMAC-SHA256 signature) and parse the payload.
- Generate short order codes and **match incoming transfers to orders**, even when banks mangle the memo.

> Status: 0.1.0, not yet published. Bank BIN table must be checked against the official NAPAS list before 1.0.

## Example

```ts
import { buildVietQR, generateOrderCode } from "vn-bank-pay";

const code = generateOrderCode();          // e.g. "DH7K3M9Q"
const payload = buildVietQR({
  bin: "970436",                           // receiving bank BIN
  accountNumber: "0123456789",
  amount: 99000,                           // VND
  memo: code,                              // diacritics removed automatically
});
// Render `payload` with any QR library; any Vietnamese banking app can scan it.
```

Webhook handler for Next.js: see `examples/nextjs-sepay-route.ts`.

## Tiếng Việt

Thư viện nhỏ, không phụ thuộc gói nào, giúp web của bạn nhận tiền chuyển khoản tự động:
tạo mã VietQR có sẵn số tiền và nội dung, xác thực webhook SePay, rồi ghép giao dịch vào đúng đơn hàng.

## Tests

```
node --test test/
```

MIT License.
