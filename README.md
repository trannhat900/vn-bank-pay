# vn-bank-pay

[![CI](https://github.com/trannhat900/vn-bank-pay/actions/workflows/ci.yml/badge.svg)](https://github.com/trannhat900/vn-bank-pay/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/vn-bank-pay)](https://www.npmjs.com/package/vn-bank-pay)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
![dependencies: 0](https://img.shields.io/badge/dependencies-0-brightgreen)

Zero-dependency TypeScript helpers for **Vietnamese bank-transfer checkout**:

- Build and parse **VietQR** (NAPAS / EMVCo) payment codes, with CRC check.
- Verify **SePay** webhooks (API key or HMAC-SHA256 signature) and parse the payload.
- Generate short order codes and **match incoming transfers to orders**, even when banks rewrite the memo.

Works in Node.js 18+ (server side). Published as ES modules with TypeScript types.

## What this library does, and what it never does

- **Runs only on your own server.** It is a set of pure functions: it builds strings, checks signatures and compares text.
- **Makes no network requests.** The source has no `fetch`, HTTP client or telemetry, and reads no environment variables. The only import is Node's built-in `node:crypto`. You can check this yourself in [`src/`](src) (about 300 lines).
- **Never sees your money or keys.** Payments go straight from your customer's bank to your own bank account. Your SePay secret stays in your own environment; you pass it to `verifySepayHmac` and it never leaves your process.
- **Needs no account, sign-up or API key from this project.** There is no hosted service behind it.
- **Zero runtime dependencies**, so there is no hidden third-party code in your install.
- **Tested in CI** on Node 22 and 24 (VietQR CRC, parsing, signature checks, memo matching). The CRC implementation is cross-checked against Python's `binascii.crc_hqx`.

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
import { verifySepayHmac, parseSepayWebhook, matchTransferAsync, SEPAY_SUCCESS_BODY } from "vn-bank-pay";

const rawBody = await req.text();           // keep the raw body for the signature check
const ok = verifySepayHmac({
  rawBody,
  signatureHeader: req.headers.get("x-sepay-signature"),
  timestampHeader: req.headers.get("x-sepay-timestamp"),
  secret: process.env.SEPAY_WEBHOOK_SECRET!,
});
if (!ok) return new Response("unauthorized", { status: 401 });

const tx = parseSepayWebhook(rawBody);
await db.transaction(async (t) => {          // all or nothing: if this fails, SePay's retry starts clean
  if (!(await t.insertTransactionOnce(tx))) return; // UNIQUE(tx.id): false means already handled
  const result = await matchTransferAsync(tx, (code) => t.findPendingOrder(code));
  // result.status: "paid" | "underpaid" | "no_match" | "ambiguous"
  if (result.status === "paid") await t.markPaid(result.order.code);
  if (result.status === "underpaid") await t.addPayment(result.order.code, tx.transferAmount);
});
return Response.json(SEPAY_SUCCESS_BODY);   // SePay expects {"success": true} within 30 s
```

Full Next.js route: [`examples/nextjs-sepay-route.ts`](examples/nextjs-sepay-route.ts).

`db` stands for your own database code. Two things are your code's job, not the library's:

- **Duplicates.** SePay resends a webhook when your endpoint fails, and the library keeps no state. Store `tx.id` with a UNIQUE constraint, in the same database transaction that marks the order paid.
- **Top-ups.** To accept a second transfer after a short one, store what you have received and return it as `paidAmount` from your lookup. Without it, each transfer is compared with the full amount.

## API

| Function | What it does |
| --- | --- |
| `buildVietQR(input)` | Build a VietQR payload string (static without `amount`, dynamic with it). `toCard: true` for card numbers. |
| `parseVietQR(payload)` | Parse a payload and verify its CRC. Throws on a bad code. |
| `verifySepayHmac(opts)` | Check `X-SePay-Signature` (`sha256=<hex>` over `timestamp.rawBody`), 5-minute window by default. |
| `verifySepayApiKey(header, key)` | Check `Authorization: Apikey <key>` in constant time. |
| `parseSepayWebhook(body)` | Validate and type a SePay webhook payload. |
| `generateOrderCode(prefix?, length?)` | Short code of capital letters and digits, no look-alike characters. |
| `extractOrderCodes(content, prefix?, length?)` | Find candidate order codes in a bank memo after normalising it. Candidates can overlap; look each one up. |
| `matchTransfer(tx, findOrder)` | Match a transfer to one pending order and report paid / underpaid / no match / ambiguous. Synchronous lookup only. |
| `matchTransferAsync(tx, findOrder)` | The same, for lookups that return a Promise. |
| `toBankSafeText(text)` | Remove Vietnamese diacritics and characters banks reject. |
| `COMMON_BANK_BINS` | A few common bank BINs. Check them against the official NAPAS list before relying on them. |

## Tiếng Việt

Thư viện nhỏ, không phụ thuộc gói nào, giúp web của bạn nhận tiền chuyển khoản tự động: tạo mã VietQR có sẵn số tiền và nội dung, xác thực webhook SePay, rồi ghép giao dịch vào đúng đơn hàng, kể cả khi ngân hàng chèn thêm chữ vào nội dung chuyển khoản.

## Need it done for you? / Cần người gắn giúp?

Tác giả nhận gắn thanh toán chuyển khoản tự động (VietQR + SePay) cho web Node.js và Next.js: **1.000.000đ** cho web đã có sẵn đơn hàng, sửa lỗi miễn phí 30 ngày. Tiền vào thẳng tài khoản của bạn. Nhắn [Trang VN Bank Pay](https://www.facebook.com/profile.php?id=61598047573327) kèm link web; bạn được trả lời có làm được không trước khi trả tiền.

The library stays free and MIT-licensed. Paid setup is optional.

## Development

```bash
npm install
npm test          # builds, then runs the tests on the built files (Node 18+)
npm run build
```

## Examples

```bash
npm install
npm run build
node examples/basic.mjs
```

[`examples/basic.mjs`](examples/basic.mjs) builds a VietQR payload, parses it back, signs and verifies a sample SePay webhook, and matches it to an order, all offline. [`examples/nextjs-sepay-route.ts`](examples/nextjs-sepay-route.ts) shows a complete Next.js webhook route.

## Security

Please report vulnerabilities privately, as described in [SECURITY.md](SECURITY.md). Do not open a public issue for them.

## Contributing

Bug reports with real (anonymised) bank memo formats are especially welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Author

Maintained by [@trannhat900](https://github.com/trannhat900), a developer in Ho Chi Minh City. Questions and bugs: [GitHub issues](https://github.com/trannhat900/vn-bank-pay/issues).

This project is independent and is not affiliated with NAPAS, SePay or any bank. VietQR and SePay are names of their respective owners, used here only to describe compatibility.

## License

MIT © trannhat900
