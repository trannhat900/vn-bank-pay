import { createHmac, timingSafeEqual } from "node:crypto";

/** Dữ liệu SePay gửi tới webhook khi có giao dịch ngân hàng. */
export interface SepayTransaction {
  id: number;
  gateway: string;
  transactionDate: string;
  accountNumber: string;
  subAccount: string | null;
  code: string | null;
  content: string;
  transferType: "in" | "out";
  description: string;
  transferAmount: number;
  accumulated: number;
  referenceCode: string;
}

/** Phản hồi SePay cần nhận (HTTP 200/201, trong 30 giây) để coi là thành công. */
export const SEPAY_SUCCESS_BODY = { success: true } as const;

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

/** Kiểm tra header `Authorization: Apikey <key>` (chế độ API Key). */
export function verifySepayApiKey(authorizationHeader: string | null | undefined, apiKey: string): boolean {
  if (!apiKey) throw new Error("Chưa cấu hình API key");
  const h = authorizationHeader ?? "";
  if (!h.startsWith("Apikey ")) return false;
  return safeEqual(h.slice(7), apiKey);
}

export interface HmacCheck {
  /** Thân request đúng nguyên bản byte, KHÔNG phải JSON đã parse rồi stringify lại. */
  rawBody: string | Uint8Array;
  /** Giá trị header X-SePay-Signature, dạng `sha256=<hex>`. */
  signatureHeader: string | null | undefined;
  /** Giá trị header X-SePay-Timestamp (giây Unix). */
  timestampHeader: string | null | undefined;
  secret: string;
  /** Thời điểm hiện tại theo giây, để test. */
  nowSeconds?: number;
  /** Độ lệch cho phép, mặc định 300 giây. */
  toleranceSeconds?: number;
}

/** Kiểm tra chữ ký HMAC-SHA256 của SePay: ký chuỗi `timestamp.rawBody`. */
export function verifySepayHmac(c: HmacCheck): boolean {
  if (!c.secret) throw new Error("Chưa cấu hình secret");
  const ts = Number(c.timestampHeader);
  if (!c.timestampHeader || !Number.isInteger(ts)) return false;
  const now = c.nowSeconds ?? Math.floor(Date.now() / 1000);
  if (Math.abs(now - ts) > (c.toleranceSeconds ?? 300)) return false;
  const body = typeof c.rawBody === "string" ? Buffer.from(c.rawBody) : Buffer.from(c.rawBody);
  const mac = createHmac("sha256", c.secret);
  mac.update(`${c.timestampHeader}.`);
  mac.update(body);
  const expected = "sha256=" + mac.digest("hex");
  return safeEqual(expected, c.signatureHeader ?? "");
}

/** Đọc và kiểm tra kiểu dữ liệu webhook. Ném lỗi nếu thiếu trường bắt buộc. */
export function parseSepayWebhook(input: unknown): SepayTransaction {
  const o = (typeof input === "string" ? JSON.parse(input) : input) as Record<string, unknown>;
  if (!o || typeof o !== "object") throw new Error("Webhook không phải object");
  const num = (k: string) => {
    const v = o[k];
    if (typeof v !== "number" || !Number.isFinite(v)) throw new Error(`Trường ${k} phải là số`);
    return v;
  };
  const str = (k: string) => (o[k] == null ? "" : String(o[k]));
  const type = o.transferType;
  if (type !== "in" && type !== "out") throw new Error("transferType phải là in hoặc out");
  return {
    id: num("id"),
    gateway: str("gateway"),
    transactionDate: str("transactionDate"),
    accountNumber: str("accountNumber"),
    subAccount: o.subAccount == null ? null : String(o.subAccount),
    code: o.code == null ? null : String(o.code),
    content: str("content"),
    transferType: type,
    description: str("description"),
    transferAmount: num("transferAmount"),
    accumulated: typeof o.accumulated === "number" ? o.accumulated : 0,
    referenceCode: str("referenceCode"),
  };
}
