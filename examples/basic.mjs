// Offline demo: build a VietQR payload, verify a signed SePay webhook, match it to an order.
// Run after `npm run build`:  node examples/basic.mjs
// All values are made up. Do not transfer money to the sample account.
import { createHmac } from "node:crypto";
import {
  buildVietQR, parseVietQR, generateOrderCode,
  verifySepayHmac, parseSepayWebhook, matchTransfer,
} from "../dist/index.js";

// 1. Create an order and its QR payload
const order = { code: generateOrderCode(), amount: 99000 };
const payload = buildVietQR({ bin: "970436", accountNumber: "0000000000", amount: order.amount, memo: order.code });
console.log("Order:", order);
console.log("VietQR payload:", payload);
console.log("Parsed back:", parseVietQR(payload));

// 2. Simulate SePay calling your webhook (the bank rewrote the memo)
const secret = "demo-secret";
const rawBody = JSON.stringify({
  id: 1, gateway: "DEMO", transactionDate: "2027-01-01 10:00:00", accountNumber: "0000000000",
  subAccount: null, code: null, content: `MBVCB.123 ${order.code.toLowerCase()} chuyen tien`,
  transferType: "in", description: "demo", transferAmount: 99000, accumulated: 0, referenceCode: "",
});
const ts = String(Math.floor(Date.now() / 1000));
const signature = "sha256=" + createHmac("sha256", secret).update(`${ts}.${rawBody}`).digest("hex");

// 3. What your webhook handler does
const ok = verifySepayHmac({ rawBody, signatureHeader: signature, timestampHeader: ts, secret });
console.log("Signature valid:", ok);
const tx = parseSepayWebhook(rawBody);
const result = matchTransfer(tx, (code) => (code === order.code ? order : undefined));
console.log("Match result:", result);
