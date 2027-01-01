/**
 * Một số mã BIN ngân hàng phổ biến cho VietQR.
 * CẦN ĐỐI CHIẾU với danh sách chính thức của NAPAS trước khi phát hành 1.0.
 * buildVietQR nhận mọi BIN 6 số, bảng này chỉ để tiện tra cứu.
 */
export const COMMON_BANK_BINS: Readonly<Record<string, { bin: string; name: string }>> = {
  VCB: { bin: "970436", name: "Vietcombank" },
  CTG: { bin: "970415", name: "VietinBank" },
  BIDV: { bin: "970418", name: "BIDV" },
  AGRIBANK: { bin: "970405", name: "Agribank" },
  TCB: { bin: "970407", name: "Techcombank" },
  MB: { bin: "970422", name: "MB Bank" },
  ACB: { bin: "970416", name: "ACB" },
  VPB: { bin: "970432", name: "VPBank" },
  TPB: { bin: "970423", name: "TPBank" },
  STB: { bin: "970403", name: "Sacombank" },
  VIB: { bin: "970441", name: "VIB" },
  SHB: { bin: "970443", name: "SHB" },
  HDB: { bin: "970437", name: "HDBank" },
  OCB: { bin: "970448", name: "OCB" },
  MSB: { bin: "970426", name: "MSB" },
};
