import { randomInt } from "node:crypto";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // bỏ I, O, 0, 1 dễ nhầm

/**
 * Tạo mã đơn ngắn để đặt vào nội dung chuyển khoản, ví dụ "DH7K3M9Q".
 * Chỉ gồm chữ in hoa và số vì nhiều ngân hàng xoá ký tự đặc biệt.
 */
export function generateOrderCode(prefix = "DH", length = 6): string {
  if (!/^[A-Z]{1,5}$/.test(prefix)) throw new Error("Tiền tố chỉ gồm 1-5 chữ in hoa");
  let s = prefix;
  for (let i = 0; i < length; i++) s += ALPHABET[randomInt(ALPHABET.length)];
  return s;
}

/**
 * Tìm mã đơn trong nội dung giao dịch. Ngân hàng hay thêm chữ phía trước,
 * đổi hoa thường, chèn hoặc bỏ dấu cách, nên so khớp trên chuỗi đã chuẩn hoá.
 */
export function extractOrderCodes(content: string, prefix = "DH", length = 6): string[] {
  const normalized = content.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const re = new RegExp(`${prefix}[${ALPHABET}]{${length}}`, "g");
  return [...new Set(normalized.match(re) ?? [])];
}

export interface PendingOrder {
  code: string;
  amount: number;
}

export interface IncomingTransfer {
  content: string;
  transferAmount: number;
  transferType: "in" | "out";
}

export type MatchResult =
  | { status: "paid"; order: PendingOrder; overpaid: number }
  | { status: "underpaid"; order: PendingOrder; missing: number }
  | { status: "no_match" }
  | { status: "ambiguous"; codes: string[] };

/** Ghép một giao dịch tiền vào với đơn đang chờ thanh toán. */
export function matchTransfer(
  transfer: IncomingTransfer,
  findOrder: (code: string) => PendingOrder | undefined,
  prefix = "DH",
  length = 6,
): MatchResult {
  if (transfer.transferType !== "in") return { status: "no_match" };
  const found = extractOrderCodes(transfer.content, prefix, length)
    .map((c) => findOrder(c))
    .filter((o): o is PendingOrder => o !== undefined);
  if (found.length === 0) return { status: "no_match" };
  if (found.length > 1) return { status: "ambiguous", codes: found.map((o) => o.code) };
  const order = found[0];
  const diff = transfer.transferAmount - order.amount;
  return diff >= 0 ? { status: "paid", order, overpaid: diff } : { status: "underpaid", order, missing: -diff };
}
