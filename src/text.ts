/** Bỏ dấu tiếng Việt và ký tự ngân hàng hay từ chối trong nội dung chuyển khoản. */
export function toBankSafeText(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .replace(/[^A-Za-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
