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
 *
 * Kết quả là các mã ỨNG VIÊN, có thể chồng lên nhau: "MA DH: DH7K3M9Q" cho cả
 * "DHDH7K3M" và "DH7K3M9Q". Luôn tra từng mã với đơn thật (matchTransfer làm sẵn).
 */
export function extractOrderCodes(content: string, prefix = "DH", length = 6): string[] {
  const normalized = content.toUpperCase().replace(/[^A-Z0-9]/g, "");
  // Lookahead để không bỏ sót mã đứng ngay sau chữ trùng tiền tố.
  const re = new RegExp(`(?=(${prefix}[${ALPHABET}]{${length}}))`, "g");
  return [...new Set(Array.from(normalized.matchAll(re), (m) => m[1]))];
}

export interface PendingOrder {
  code: string;
  amount: number;
  /** Tổng tiền đã nhận trước giao dịch này, để cộng dồn khi khách chuyển bù. Mặc định 0. */
  paidAmount?: number;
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

type FoundOrder = PendingOrder | null | undefined;

function decide(transfer: IncomingTransfer, candidates: FoundOrder[]): MatchResult {
  const found = candidates.filter((o): o is PendingOrder => o != null);
  if (found.length === 0) return { status: "no_match" };
  if (found.length > 1) return { status: "ambiguous", codes: found.map((o) => o.code) };
  const order = found[0];
  const diff = transfer.transferAmount + (order.paidAmount ?? 0) - order.amount;
  if (!Number.isFinite(diff)) throw new Error("Số tiền của đơn hoặc giao dịch không phải số hợp lệ");
  return diff >= 0 ? { status: "paid", order, overpaid: diff } : { status: "underpaid", order, missing: -diff };
}

/**
 * Ghép một giao dịch tiền vào với đơn đang chờ thanh toán.
 * findOrder phải trả kết quả ngay; nếu tra database bất đồng bộ, dùng matchTransferAsync.
 * Hàm này không chống trùng: hãy bỏ qua giao dịch đã xử lý (theo tx.id) trước khi gọi.
 */
export function matchTransfer(
  transfer: IncomingTransfer,
  findOrder: (code: string) => FoundOrder,
  prefix = "DH",
  length = 6,
): MatchResult {
  if (transfer.transferType !== "in") return { status: "no_match" };
  const candidates = extractOrderCodes(transfer.content, prefix, length).map((c) => {
    const o = findOrder(c);
    if (o && typeof (o as { then?: unknown }).then === "function") {
      throw new Error("findOrder trả về Promise: hãy dùng await matchTransferAsync(...)");
    }
    return o;
  });
  return decide(transfer, candidates);
}

/** Như matchTransfer, nhưng findOrder được phép bất đồng bộ (Prisma, Drizzle, pg, fetch...). */
export async function matchTransferAsync(
  transfer: IncomingTransfer,
  findOrder: (code: string) => FoundOrder | Promise<FoundOrder>,
  prefix = "DH",
  length = 6,
): Promise<MatchResult> {
  if (transfer.transferType !== "in") return { status: "no_match" };
  const candidates: FoundOrder[] = [];
  // Tra lần lượt: an toàn khi dùng chung một kết nối trong transaction.
  for (const c of extractOrderCodes(transfer.content, prefix, length)) candidates.push(await findOrder(c));
  return decide(transfer, candidates);
}
