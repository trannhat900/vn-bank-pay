// Ví dụ: app/api/sepay/route.ts trong Next.js (App Router)
// Nhận webhook SePay, xác thực chữ ký, ghép vào đơn hàng, trả {"success": true}.
import { verifySepayHmac, parseSepayWebhook, matchTransferAsync, SEPAY_SUCCESS_BODY } from "vn-bank-pay";
import type { PendingOrder, SepayTransaction } from "vn-bank-pay";

// Thay bằng cơ sở dữ liệu thật của bạn.
interface Tx {
  /** INSERT với UNIQUE(id), bỏ qua nếu trùng. Trả false khi giao dịch đã có. */
  insertTransactionOnce(tx: SepayTransaction): Promise<boolean>;
  /** Đơn đang chờ, kèm paidAmount là tổng đã nhận. Nên khoá dòng (SELECT ... FOR UPDATE). */
  findPendingOrder(code: string): Promise<PendingOrder | null>;
  markPaid(code: string): Promise<void>;
  addPayment(code: string, amount: number): Promise<void>;
}
declare const db: { transaction(run: (t: Tx) => Promise<void>): Promise<void> };

export async function POST(req: Request) {
  const rawBody = await req.text(); // giữ nguyên thân request để kiểm chữ ký
  const ok = verifySepayHmac({
    rawBody,
    signatureHeader: req.headers.get("x-sepay-signature"),
    timestampHeader: req.headers.get("x-sepay-timestamp"),
    secret: process.env.SEPAY_WEBHOOK_SECRET ?? "",
  });
  if (!ok) return new Response("unauthorized", { status: 401 });

  const tx = parseSepayWebhook(rawBody);
  // Ghi giao dịch và cập nhật đơn trong CÙNG một transaction: nếu lỗi giữa chừng,
  // tất cả được hoàn tác, route trả 500 và lần SePay gửi lại sẽ xử lý từ đầu.
  await db.transaction(async (t) => {
    if (!(await t.insertTransactionOnce(tx))) return; // SePay gửi trùng
    const result = await matchTransferAsync(tx, (code) => t.findPendingOrder(code));
    if (result.status === "paid") await t.markPaid(result.order.code);
    if (result.status === "underpaid") await t.addPayment(result.order.code, tx.transferAmount);
    // no_match / ambiguous: giao dịch đã được lưu, hãy xem lại bằng tay
  });
  return Response.json(SEPAY_SUCCESS_BODY);
}
