// Giá vốn BÌNH QUÂN GIA QUYỀN LIÊN HOÀN — công thức DUY NHẤT của hệ thống (SRS D8, Bước 5 F5.0 bước 4).
//   NHẬP: đơn giá bình quân tính lại = (giá trị tồn cũ + số lượng nhập × đơn giá nhập) / tồn sau
//   XUẤT: xuất theo đơn giá bình quân hiện hành; đơn giá này KHÔNG đổi sau khi xuất
// Hàm thuần (không đụng CSDL) → kiểm thử trực tiếp được bằng đúng các con số trong AC (US-TK-01, TK-02).

// Làm tròn đúng kiểu cột: đơn giá / số lượng DECIMAL(18,4), tiền DECIMAL(18,2) — tránh sai số số thực dồn qua nhiều phiếu
export const r2 = (n) => Math.round(n * 100) / 100;
export const r4 = (n) => Math.round(n * 10000) / 10000;

export function tinhGiaVon({ laNhap, soLuong, tonTruoc, giaTriTruoc, donGiaBinhQuanTruoc, donGiaNhap }) {
  const tonSau = r4(tonTruoc + (laNhap ? soLuong : -soLuong));

  if (!laNhap) {
    const donGiaVon = donGiaBinhQuanTruoc;
    const thanhTienVon = r2(soLuong * donGiaVon);
    return {
      tonSau,
      donGiaVon,
      thanhTienVon,
      donGiaBinhQuan: donGiaBinhQuanTruoc,
      // Xuất hết thì giá trị tồn về đúng 0 — không để đọng vài đồng lẻ do làm tròn (US-TK-02 AC2)
      giaTriSau: tonSau > 0 ? Math.max(0, r2(giaTriTruoc - thanhTienVon)) : 0,
    };
  }

  // Nhập không kèm đơn giá (nhập khác, nhập từ sản xuất…) → kế thừa đơn giá bình quân hiện hành,
  // tránh pha loãng giá vốn về 0. Riêng NHAP_MUA bắt buộc đơn giá > 0 — chặn ở validator.
  const donGiaVon = donGiaNhap > 0 ? donGiaNhap : donGiaBinhQuanTruoc;
  const thanhTienVon = r2(soLuong * donGiaVon);
  const giaTriSau = r2(giaTriTruoc + thanhTienVon);
  return {
    tonSau,
    donGiaVon,
    thanhTienVon,
    giaTriSau,
    donGiaBinhQuan: tonSau > 0 ? r4(giaTriSau / tonSau) : 0,
  };
}
