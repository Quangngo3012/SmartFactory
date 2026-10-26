// Đồng bộ kết quả kiểm định ĐẦU RA về Lệnh Sản Xuất.
//
// Nguyên tắc: mỗi sản phẩm làm ra cuối cùng chỉ có 2 kết cục — ĐẠT hoặc HUỶ.
// "Sửa lại" chỉ là trạng thái tạm: hàng đó quay về tổ SX, sửa xong QC kiểm lần nữa,
// rồi mới thành đạt hoặc huỷ. Nên trạng thái lệnh chỉ căn cứ vào (đạt + huỷ):
//
//   soLuongDaLam  chưa đủ soLuongYeuCau        → DANG_THUC_HIEN (tổ SX còn phải làm)
//   đã đủ nhưng (đạt + huỷ) < đã làm           → CHO_QC (còn hàng chưa có kết luận cuối,
//                                                 kể cả hàng đang nằm ở khâu sửa lại)
//   (đạt + huỷ) >= đã làm                      → HOAN_THANH
//
// Nhờ vậy cộng dồn nhiều phiếu QC (kiểm lần đầu + kiểm lại sau khi sửa) không bị đếm trùng.

import LenhSanXuat from '../models/LenhSanXuat.js';
import KiemTraChatLuong from '../models/KiemTraChatLuong.js';

export const dongBoKetQuaQC = async (lenhSanXuatId) => {
  if (!lenhSanXuatId) return null;

  const lenh = await LenhSanXuat.findById(lenhSanXuatId);
  if (!lenh) return null;
  if (lenh.trangThai === 'DA_HUY') return lenh;

  const phieus = await KiemTraChatLuong.find({
    lenhSanXuat: lenhSanXuatId,
    loaiKiemDinh: 'DAU_RA',
  }).select('danhSachKiemTra');

  // Gom kết quả mọi phiếu QC theo từng mã sản phẩm
  const ketQua = {};
  for (const phieu of phieus) {
    for (const dong of phieu.danhSachKiemTra || []) {
      if (!dong.hangHoa) continue;
      const key = String(dong.hangHoa);
      if (!ketQua[key]) ketQua[key] = { dat: 0, huy: 0, suaLai: 0 };
      ketQua[key].dat += Number(dong.soLuongDat) || 0;
      ketQua[key].huy += Number(dong.soLuongHuy) || 0;
      ketQua[key].suaLai += Number(dong.soLuongSuaLai) || 0;
    }
  }

  lenh.danhSachSanPham = lenh.danhSachSanPham.map((sp) => {
    const r = ketQua[String(sp.sanPham)] || { dat: 0, huy: 0, suaLai: 0 };
    // Không cho kết quả QC vượt quá số đã làm ra
    sp.soLuongDat = Math.min(r.dat, sp.soLuongDaLam);
    sp.soLuongHuy = Math.min(r.huy, Math.max(0, sp.soLuongDaLam - sp.soLuongDat));
    sp.soLuongSuaLai = r.suaLai;
    return sp;
  });

  const lamDu = lenh.danhSachSanPham.every((sp) => sp.soLuongDaLam >= sp.soLuongYeuCau);
  const chotXong = lenh.danhSachSanPham.every(
    (sp) => sp.soLuongDat + sp.soLuongHuy >= sp.soLuongDaLam
  );
  const coTienDo = lenh.danhSachSanPham.some((sp) => sp.soLuongDaLam > 0);

  if (lamDu && chotXong) lenh.trangThai = 'HOAN_THANH';
  else if (lamDu) lenh.trangThai = 'CHO_QC';
  else if (coTienDo) lenh.trangThai = 'DANG_THUC_HIEN';
  else lenh.trangThai = 'CHUA_THUC_HIEN';

  await lenh.save();
  return lenh;
};

// Số lượng còn chờ QC kết luận (gồm cả hàng đang sửa lại) — dùng cho hiển thị
export const soLuongChoXuLy = (sp) =>
  Math.max(0, (sp.soLuongDaLam || 0) - (sp.soLuongDat || 0) - (sp.soLuongHuy || 0));
