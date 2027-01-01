import { crc16ccitt } from "./crc16.ts";
import { toBankSafeText } from "./text.ts";

/** GUID của NAPAS trong trường 38.00. */
export const NAPAS_GUID = "A000000727";

export interface VietQRInput {
  /** Mã BIN 6 số của ngân hàng nhận (ví dụ 970436). */
  bin: string;
  /** Số tài khoản (hoặc số thẻ nếu toCard = true). */
  accountNumber: string;
  /** Số tiền VND, số nguyên dương. Bỏ trống để người trả tự nhập. */
  amount?: number;
  /** Nội dung chuyển khoản. Sẽ được bỏ dấu tự động. */
  memo?: string;
  /** true nếu chuyển tới số thẻ thay vì số tài khoản. */
  toCard?: boolean;
  /** Độ dài tối đa của nội dung, mặc định 25 theo chuẩn EMVCo. */
  maxMemoLength?: number;
}

export interface VietQRData {
  bin: string;
  accountNumber: string;
  serviceCode: string;
  amount?: number;
  memo?: string;
  dynamic: boolean;
}

function tlv(id: string, value: string): string {
  const len = new TextEncoder().encode(value).length;
  if (len > 99) throw new Error(`Trường ${id} dài quá 99 byte`);
  return id + String(len).padStart(2, "0") + value;
}

/** Tạo chuỗi dữ liệu VietQR để vẽ thành mã QR. */
export function buildVietQR(input: VietQRInput): string {
  const { bin, accountNumber } = input;
  if (!/^\d{6}$/.test(bin)) throw new Error("BIN phải gồm đúng 6 chữ số");
  if (!/^[A-Za-z0-9]{1,19}$/.test(accountNumber)) {
    throw new Error("Số tài khoản chỉ gồm chữ và số, tối đa 19 ký tự");
  }
  const hasAmount = input.amount !== undefined;
  if (hasAmount) {
    const a = input.amount as number;
    if (!Number.isInteger(a) || a <= 0 || String(a).length > 13) {
      throw new Error("Số tiền phải là số nguyên dương, tối đa 13 chữ số");
    }
  }
  let memo: string | undefined;
  if (input.memo !== undefined) {
    memo = toBankSafeText(input.memo);
    const max = input.maxMemoLength ?? 25;
    if (memo.length > max) throw new Error(`Nội dung dài quá ${max} ký tự sau khi bỏ dấu`);
    if (memo.length === 0) memo = undefined;
  }

  const beneficiary = tlv("00", bin) + tlv("01", accountNumber);
  const merchant =
    tlv("00", NAPAS_GUID) + tlv("01", beneficiary) + tlv("02", input.toCard ? "QRIBFTTC" : "QRIBFTTA");

  let payload =
    tlv("00", "01") +
    tlv("01", hasAmount ? "12" : "11") +
    tlv("38", merchant) +
    tlv("53", "704") +
    (hasAmount ? tlv("54", String(input.amount)) : "") +
    tlv("58", "VN") +
    (memo ? tlv("62", tlv("08", memo)) : "");
  payload += "6304";
  return payload + crc16ccitt(payload);
}

/** Tách chuỗi TLV một cấp thành map id -> value. */
export function parseTLV(data: string): Map<string, string> {
  const out = new Map<string, string>();
  let i = 0;
  while (i < data.length) {
    const id = data.slice(i, i + 2);
    const len = Number(data.slice(i + 2, i + 4));
    if (id.length < 2 || Number.isNaN(len)) throw new Error("Chuỗi TLV hỏng");
    const value = data.slice(i + 4, i + 4 + len);
    if (value.length !== len) throw new Error("Chuỗi TLV bị cắt cụt");
    out.set(id, value);
    i += 4 + len;
  }
  return out;
}

/** Đọc lại chuỗi VietQR, kiểm tra CRC. Ném lỗi nếu sai. */
export function parseVietQR(payload: string): VietQRData {
  if (payload.length < 8) throw new Error("Chuỗi quá ngắn");
  const body = payload.slice(0, -4);
  const crc = payload.slice(-4);
  if (!body.endsWith("6304")) throw new Error("Thiếu trường CRC ở cuối");
  if (crc16ccitt(body).toUpperCase() !== crc.toUpperCase()) throw new Error("CRC không khớp");

  const top = parseTLV(body.slice(0, -4));
  const merchantRaw = top.get("38");
  if (!merchantRaw) throw new Error("Thiếu trường 38");
  const merchant = parseTLV(merchantRaw);
  if (merchant.get("00") !== NAPAS_GUID) throw new Error("Không phải mã VietQR của NAPAS");
  const beneficiary = parseTLV(merchant.get("01") ?? "");
  const additional = top.get("62") ? parseTLV(top.get("62") as string) : undefined;
  const amountRaw = top.get("54");

  return {
    bin: beneficiary.get("00") ?? "",
    accountNumber: beneficiary.get("01") ?? "",
    serviceCode: merchant.get("02") ?? "",
    amount: amountRaw ? Number(amountRaw) : undefined,
    memo: additional?.get("08"),
    dynamic: top.get("01") === "12",
  };
}
