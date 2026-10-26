// Tính giá vốn theo phương pháp BÌNH QUÂN GIA QUYỀN LIÊN HOÀN.
//   NHẬP: đơn giá bình quân được tính lại = (giá trị tồn cũ + giá trị nhập) / số lượng sau nhập
//   XUẤT: xuất theo đơn giá bình quân hiện hành, đơn giá này KHÔNG đổi sau khi xuất
// Dùng chung cho phieuNhapXuatController và phieuDeNghiController để công thức không bị lệch nhau.

// Làm tròn tiền — tránh sai số dồn của số thực khi cộng trừ giá trị tồn
const r2 = (n) => Math.round(n * 100) / 100;
const r4 = (n) => Math.round(n * 10000) / 10000;

export const tinhGiaVon = ({
  isNhap,
  tonSau,
  giaTriTruoc,
  donGiaBinhQuanTruoc,
  soLuong,
  donGiaNhap,
}) => {
  const bqTruoc = Number(donGiaBinhQuanTruoc) || 0;
  const giaTriCu = Number(giaTriTruoc) || 0;

  if (!isNhap) {
    const donGiaVon = bqTruoc;
    const thanhTienVon = r2(soLuong * donGiaVon);
    return {
      donGiaVon,
      thanhTienVon,
      donGiaBinhQuan: bqTruoc,
      // Hết tồn thì đưa giá trị tồn về 0, không để lại phần lẻ do làm tròn
      giaTriTon: tonSau > 0 ? Math.max(0, r2(giaTriCu - thanhTienVon)) : 0,
    };
  }

  // Nhập không kèm đơn giá (vd: hoàn tất phiếu đề nghị — phiếu này không có ô đơn giá)
  // thì kế thừa đơn giá bình quân hiện hành, tránh pha loãng giá vốn về 0.
  const donGiaVon = Number(donGiaNhap) > 0 ? Number(donGiaNhap) : bqTruoc;
  const thanhTienVon = r2(soLuong * donGiaVon);
  const giaTriTon = r2(giaTriCu + thanhTienVon);

  return {
    donGiaVon,
    thanhTienVon,
    giaTriTon,
    donGiaBinhQuan: tonSau > 0 ? r4(giaTriTon / tonSau) : 0,
  };
};
