import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import {
  crc16ccitt, toBankSafeText, buildVietQR, parseVietQR,
  verifySepayApiKey, verifySepayHmac, parseSepayWebhook,
  generateOrderCode, extractOrderCodes, matchTransfer, matchTransferAsync,
} from "../dist/index.js";

test("CRC-16/CCITT-FALSE khớp giá trị kiểm tra chuẩn", () => {
  assert.equal(crc16ccitt("123456789"), "29B1");
});

test("bỏ dấu tiếng Việt", () => {
  assert.equal(toBankSafeText("Thanh toán đơn #DH-12  Đà Nẵng"), "Thanh toan don DH 12 Da Nang");
});

test("tạo VietQR có số tiền và nội dung, đọc lại đúng", () => {
  const p = buildVietQR({ bin: "970436", accountNumber: "0123456789", amount: 150000, memo: "DH2026001" });
  assert.ok(p.startsWith("000201010212"));
  assert.ok(p.includes("0010A000000727"));
  assert.ok(p.includes("0208QRIBFTTA"));
  assert.ok(p.includes("5406150000"));
  const d = parseVietQR(p);
  assert.deepEqual(d, {
    bin: "970436", accountNumber: "0123456789", serviceCode: "QRIBFTTA",
    amount: 150000, memo: "DH2026001", dynamic: true,
  });
});

test("cấu trúc khớp ví dụ công khai (trừ CRC)", () => {
  const p = buildVietQR({ bin: "970436", accountNumber: "0123456789", amount: 150000, memo: "DH2026001" });
  assert.equal(
    p.slice(0, -4),
    "00020101021238540010A00000072701240006970436011001234567890208QRIBFTTA530370454061500005802VN62130809DH20260016304",
  );
});

test("QR tĩnh không có số tiền, chuyển tới thẻ", () => {
  const d = parseVietQR(buildVietQR({ bin: "970422", accountNumber: "9704221234567890", toCard: true }));
  assert.equal(d.dynamic, false);
  assert.equal(d.amount, undefined);
  assert.equal(d.serviceCode, "QRIBFTTC");
});

test("từ chối đầu vào sai", () => {
  assert.throws(() => buildVietQR({ bin: "97043", accountNumber: "1" }));
  assert.throws(() => buildVietQR({ bin: "970436", accountNumber: "12-34" }));
  assert.throws(() => buildVietQR({ bin: "970436", accountNumber: "1", amount: 10.5 }));
  assert.throws(() => buildVietQR({ bin: "970436", accountNumber: "1", memo: "x".repeat(26) }));
});

test("phát hiện CRC sai", () => {
  const p = buildVietQR({ bin: "970436", accountNumber: "0123456789" });
  const broken = p.slice(0, -1) + (p.endsWith("0") ? "1" : "0");
  assert.throws(() => parseVietQR(broken), /CRC/);
});

test("xác thực API key của SePay", () => {
  assert.equal(verifySepayApiKey("Apikey abc123", "abc123"), true);
  assert.equal(verifySepayApiKey("Apikey wrong", "abc123"), false);
  assert.equal(verifySepayApiKey("Bearer abc123", "abc123"), false);
  assert.equal(verifySepayApiKey(undefined, "abc123"), false);
});

test("xác thực chữ ký HMAC của SePay", () => {
  const body = '{"id":1,"transferType":"in"}';
  const ts = "1767225600";
  const sig = "sha256=" + createHmac("sha256", "s3cret").update(`${ts}.${body}`).digest("hex");
  const base = { rawBody: body, signatureHeader: sig, timestampHeader: ts, secret: "s3cret", nowSeconds: 1767225700 };
  assert.equal(verifySepayHmac(base), true);
  assert.equal(verifySepayHmac({ ...base, rawBody: body + " " }), false);
  assert.equal(verifySepayHmac({ ...base, nowSeconds: 1767225600 + 301 }), false);
  assert.equal(verifySepayHmac({ ...base, secret: "other" }), false);
});

test("đọc webhook SePay", () => {
  const tx = parseSepayWebhook({
    id: 10231, gateway: "TPBank", transactionDate: "2025-01-15 09:30:00", accountNumber: "0987654321",
    subAccount: "", code: null, content: "Payment for order 7781", transferType: "in",
    description: "x", transferAmount: 250000, accumulated: 0, referenceCode: "",
  });
  assert.equal(tx.id, 10231);
  assert.equal(tx.code, null);
  assert.throws(() => parseSepayWebhook({ id: "1", transferType: "in", transferAmount: 1 }));
});

test("mã đơn và ghép giao dịch", () => {
  const code = generateOrderCode();
  assert.match(code, /^DH[A-HJ-NP-Z2-9]{6}$/);
  assert.deepEqual(extractOrderCodes(`MBVCB.123.ND: ${code.toLowerCase()} chuyen tien`), [code]);
  assert.deepEqual(extractOrderCodes(`CT ${code.slice(0, 4)} ${code.slice(4)} FT123`), [code]);

  const orders = new Map([[code, { code, amount: 99000 }]]);
  const find = (c) => orders.get(c);
  assert.deepEqual(matchTransfer({ content: `TT ${code}`, transferAmount: 99000, transferType: "in" }, find),
    { status: "paid", order: { code, amount: 99000 }, overpaid: 0 });
  assert.equal(matchTransfer({ content: `TT ${code}`, transferAmount: 50000, transferType: "in" }, find).status, "underpaid");
  assert.equal(matchTransfer({ content: `TT ${code}`, transferAmount: 99000, transferType: "out" }, find).status, "no_match");
  assert.equal(matchTransfer({ content: "khong co ma", transferAmount: 99000, transferType: "in" }, find).status, "no_match");
});

const ORDER = { code: "DH7K3M9Q", amount: 99000 };
const findOrder = (c) => (c === ORDER.code ? ORDER : undefined);
const transfer = (content, transferAmount = 99000) => ({ content, transferAmount, transferType: "in" });

test("không bỏ sót mã đứng sau chữ trùng tiền tố", () => {
  for (const memo of ["MA DH: DH7K3M9Q", "Thanh toan DH DH7K3M9Q", "ACDH DH7K3M9Q", "SDH2 DH7K3M9Q"]) {
    assert.equal(matchTransfer(transfer(memo), findOrder).status, "paid", memo);
  }
});

test("hai mã đơn thật trong một giao dịch là ambiguous", () => {
  const r = matchTransfer(transfer("DH7K3M9Q DHABCDEF"), (c) => ({ code: c, amount: 1 }));
  assert.equal(r.status, "ambiguous");
  const known = new Set(["DH7K3M9Q", "DHABCDEF"]);
  assert.deepEqual(
    matchTransfer(transfer("DH7K3M9Q DHABCDEF"), (c) => (known.has(c) ? { code: c, amount: 1 } : null)),
    { status: "ambiguous", codes: ["DH7K3M9Q", "DHABCDEF"] },
  );
});

test("matchTransferAsync dùng được với database bất đồng bộ", async () => {
  const r = await matchTransferAsync(transfer("MA DH: DH7K3M9Q"), async (c) => findOrder(c) ?? null);
  assert.deepEqual(r, { status: "paid", order: ORDER, overpaid: 0 });
  assert.equal((await matchTransferAsync(transfer("khong co"), async () => null)).status, "no_match");
  await assert.rejects(matchTransferAsync(transfer(ORDER.code), async () => { throw new Error("db down"); }), /db down/);
});

test("matchTransfer báo lỗi rõ khi findOrder trả Promise", () => {
  assert.throws(() => matchTransfer(transfer(ORDER.code), async () => ORDER), /matchTransferAsync/);
});

test("cộng dồn tiền chuyển bù qua paidAmount", () => {
  const withPaid = (paidAmount) => () => ({ ...ORDER, paidAmount });
  assert.equal(matchTransfer(transfer(ORDER.code, 49000), withPaid(50000)).status, "paid");
  const short = matchTransfer(transfer(ORDER.code, 40000), withPaid(50000));
  assert.equal(short.status, "underpaid");
  assert.equal(short.missing, 9000);
});

test("findOrder trả null, hoặc đơn có số tiền hỏng", () => {
  assert.equal(matchTransfer(transfer(ORDER.code), () => null).status, "no_match");
  assert.throws(() => matchTransfer(transfer(ORDER.code), () => ({ code: ORDER.code })), /không phải số/);
});
