# vn-bank-pay

[![CI](https://github.com/trannhat900/vn-bank-pay/actions/workflows/ci.yml/badge.svg)](https://github.com/trannhat900/vn-bank-pay/actions/workflows/ci.yml)

Zero-dependency TypeScript helpers for **Vietnamese bank-transfer checkout**:

- Build and parse **VietQR** (NAPAS / EMVCo) payment codes, with CRC check.
- Verify **SePay** webhooks (API key or HMAC-SHA256 signature) and parse the payload.
- Generate short order codes and **match incoming transfers to orders**, even when banks rewrite the memo.

Works in Node.js 18+ (server side). Published as ES modules with TypeScript types.

## Install

```bash
npm install vn-bank-pay
```

## Show a VietQR code

```ts
import { buildVietQR, generateOrderCode } from "vn-bank-pay";

const code = generateOrderCode();          // e.g. "DH7K3M9Q"
const payload = buildVietQR({
  bin: "970436",                           // receiving bank BIN (6 digits)
  accountNumber: "0123456789",
  amount: 99000,                           // VND, optional
  memo: code,                              // Vietnamese diacritics removed automatically
});
// Render `payload` with any QR library (e.g. `qrcode`); Vietnamese banking apps can scan it.
```

## Receive a SePay webhook

```ts
import { verifySepayHmac, parseSepayWebhook, matchTransfer, SEPAY_SUCCESS_BODY } from "vn-bank-pay";

const rawBody = await req.text();           // keep the raw body for the signature check
const ok = verifySepayHmac({
  rawBody,
  signatureHeader: req.headers.get("x-sepay-signature"),
  timestampHeader: req.headers.get("x-sepay-timestamp"),
  secret: process.env.SEPAY_WEBHOOK_SECRET!,
});
if (!ok) return new Response("unauthorized", { status: 401 });

const tx = parseSepayWebhook(rawBody);      // dedupe by tx.id: SePay retries on failure
const result = matchTransfer(tx, (code) => findPendingOrder(code));
// result.status: "paid" | "underpaid" | "no_match" | "ambiguous"
return Response.json(SEPAY_SUCCESS_BODY);   // SePay expects {"success": true} within 30 s
```

Full Next.js route: [`examples/nextjs-sepay-route.ts`](examples/nextjs-sepay-route.ts).

## API

| Function | What it does |
| --- | --- |
| `buildVietQR(input)` | Build a VietQR payload string (static without `amount`, dynamic with it). `toCard: true` for card numbers. |
| `parseVietQR(payload)` | Parse a payload and verify its CRC. Throws on a bad code. |
| `verifySepayHmac(opts)` | Check `X-SePay-Signature` (`sha256=<hex>` over `timestamp.rawBody`), 5-minute window by default. |
| `verifySepayApiKey(header, key)` | Check `Authorization: Apikey <key>` in constant time. |
| `parseSepayWebhook(body)` | Validate and type a SePay webhook payload. |
| `generateOrderCode(prefix?, length?)` | Short code of capital letters and digits, no look-alike characters. |
| `extractOrderCodes(content, prefix?, length?)` | Find order codes in a bank memo after normalising it. |
| `matchTransfer(tx, findOrder)` | Match a transfer to one pending order and report paid / underpaid / no match / ambiguous. |
| `toBankSafeText(text)` | Remove Vietnamese diacritics and characters banks reject. |
| `COMMON_BANK_BINS` | A few common bank BINs. Check them against the official NAPAS list before relying on them. |

## Tiếng Việt

Thư viện nhỏ, không phụ thuộc gói nào, giúp web của bạn nhận tiền chuyển khoản tự động: tạo mã VietQR có sẵn số tiền và nội dung, xác thực webhook SePay, rồi ghép giao dịch vào đúng đơn hàng, kể cả khi ngân hàng chèn thêm chữ vào nội dung chuyển khoản.

## Development

```bash
npm install
npm test          # builds, then runs the tests on the built files (Node 18+)
npm run build
```

## License

MIT © trannhat900
