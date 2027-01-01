/**
 * CRC-16/CCITT-FALSE, dùng cho trường 63 của mã EMVCo/VietQR.
 * Đa thức 0x1021, giá trị đầu 0xFFFF, không đảo bit, không XOR cuối.
 */
export function crc16ccitt(input: string): string {
  let crc = 0xffff;
  const bytes = new TextEncoder().encode(input);
  for (const byte of bytes) {
    crc ^= byte << 8;
    for (let i = 0; i < 8; i++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}
