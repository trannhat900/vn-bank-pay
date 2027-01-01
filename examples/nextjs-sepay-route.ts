// Ví dụ: app/api/sepay/route.ts trong Next.js (App Router)
// Nhận webhook SePay, xác thực chữ ký, ghép vào đơn hàng, trả {"success": true}.
import { verifySepayHmac, parseSepayWebhook, matchTransfer, SEPAY_SUCCESS_BODY } from "vn-bank-pay";

// Thay bằng cơ sở dữ liệu thật của bạn.
declare const db: {
  seenTransaction(id: number): Promise<boolean>;
  recordTransaction(id: number): Promise<void>;
  findPendingOrder(code: string): { code: string; amount: number } | undefined;
  markPaid(code: string): Promise<void>;
};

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
  // SePay có thể gửi lại cùng một giao dịch: chống xử lý trùng bằng tx.id
  if (!(await db.seenTransaction(tx.id))) {
    await db.recordTransaction(tx.id);
    const result = matchTransfer(tx, (code) => db.findPendingOrder(code));
    if (result.status === "paid") await db.markPaid(result.order.code);
  }
  return Response.json(SEPAY_SUCCESS_BODY);
}
