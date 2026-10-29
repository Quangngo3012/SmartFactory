// F4.5 — đồng bộ kết quả QC đầu ra vào lệnh sản xuất. Dịch vụ nội bộ, không có API; luôn chạy TRONG transaction của người gọi.
// Đây là nơi DUY NHẤT tính trạng thái lệnh từ số liệu (tiến độ F4.2 và phiếu QC F4.4 đều gọi lại hàm này).
//
// Nguyên tắc chống đếm trùng: mỗi sản phẩm làm ra cuối cùng chỉ có 2 kết cục — ĐẠT hoặc HUỶ. "Sửa lại" là trạng thái tạm:
// hàng quay về tổ, sửa xong QC kiểm lần nữa trên phiếu khác. Nên lệnh chỉ đóng khi (đạt + huỷ) ≥ đã làm ở mọi dòng.
import { QueryTypes } from 'sequelize';
import sequelize from '../config/db.js';
import { LenhSanXuat, LenhSXSanPham, KET_LUAN_QC } from '../models/SanXuatQC.js';
import { KeHoachSanXuat } from '../models/BomKeHoach.js';

// Khoá dòng lệnh ĐẦU transaction (trước mọi lệnh ghi): hai phiếu QC / hai lần báo tiến độ cùng lúc cho một lệnh phải đi
// lần lượt — người sau chờ người trước commit rồi mới cộng, nên tổng không bị mất phần của nhau (cùng cách F5.0 khoá dòng tồn)
export async function khoaLenh(lenhId, transaction) {
  const [dong] = await sequelize.query('SELECT Id FROM dbo.LenhSanXuat WITH (UPDLOCK, HOLDLOCK) WHERE Id = :id',
    { replacements: { id: lenhId }, type: QueryTypes.SELECT, transaction });
  return Boolean(dong);
}

export function tinhTrangThaiLenh(cacDong) {
  const lamDu = cacDong.every((d) => d.soLuongDaLam >= d.soLuongYeuCau);
  const chotXong = cacDong.every((d) => d.soLuongDat + d.soLuongHuy >= d.soLuongDaLam);
  if (lamDu && chotXong) return 'HOAN_THANH';
  if (lamDu) return 'CHO_QC';                                   // tổ báo đủ số — KHÔNG tự hoàn thành (US-QD-05 AC2)
  if (cacDong.some((d) => d.soLuongDaLam > 0)) return 'DANG_THUC_HIEN';
  return 'CHUA_THUC_HIEN';
}

// Lệnh vừa hoàn thành → kế hoạch của nó hoàn thành trong cùng transaction: vật tư thôi bị giữ chỗ (Q1, SRS Phần 0)
export async function hoanThanhKeHoachCuaLenh(lenh, transaction) {
  if (!lenh.keHoachId) return;
  await KeHoachSanXuat.update({ trangThai: 'HOAN_THANH' },
    { where: { id: lenh.keHoachId, trangThai: 'DA_DUYET' }, transaction });
}

export async function dongBoKetQuaQC(lenhId, transaction) {
  const lenh = await LenhSanXuat.findByPk(lenhId, { transaction });
  if (!lenh || ['DA_HUY', 'HOAN_THANH'].includes(lenh.trangThai)) return lenh;

  // Chỉ cộng phiếu ĐẦU RA ĐÃ KẾT LUẬN — phiếu nháp "Chờ kiểm tra" không được làm lệnh tự đóng (US-QC-03 AC5 🔧)
  const tong = await sequelize.query(`
    SELECT ct.hangHoaId, SUM(ct.soLuongDat) AS dat, SUM(ct.soLuongHuy) AS huy, SUM(ct.soLuongSuaLai) AS suaLai
    FROM dbo.QC_ChiTiet ct JOIN dbo.KiemTraChatLuong qc ON qc.Id = ct.kiemTraId
    WHERE qc.lenhSanXuatId = :lenh AND qc.loaiKiemDinh = 'DAU_RA' AND qc.ketQua IN (:ketLuan)
    GROUP BY ct.hangHoaId`, { replacements: { lenh: lenhId, ketLuan: KET_LUAN_QC }, type: QueryTypes.SELECT, transaction });
  const theoHang = new Map(tong.map((t) => [t.hangHoaId, t]));

  const cacDong = await LenhSXSanPham.findAll({ where: { lenhId }, order: [['id', 'ASC']], transaction });
  for (const dong of cacDong) {
    const { dat = 0, huy = 0, suaLai = 0 } = theoHang.get(dong.sanPhamId) || {};
    const daLam = Number(dong.soLuongDaLam);
    // QC không được vượt số tổ đã làm; "sửa lại" chỉ là phần CHƯA có kết luận cuối — kiểm lại đạt rồi thì không còn đếm là đang sửa
    const soLuongDat = Math.min(dat, daLam);
    const soLuongHuy = Math.min(huy, daLam - soLuongDat);
    const soLuongSuaLai = Math.min(suaLai, daLam - soLuongDat - soLuongHuy);
    await dong.update({ soLuongDat, soLuongHuy, soLuongSuaLai }, { transaction });
  }

  const truoc = lenh.trangThai;
  const trangThai = tinhTrangThaiLenh(cacDong.map((d) => ({
    soLuongYeuCau: Number(d.soLuongYeuCau), soLuongDaLam: Number(d.soLuongDaLam),
    soLuongDat: Number(d.soLuongDat), soLuongHuy: Number(d.soLuongHuy),
  })));
  if (trangThai !== truoc) await lenh.update({ trangThai }, { transaction });
  if (trangThai === 'HOAN_THANH') await hoanThanhKeHoachCuaLenh(lenh, transaction);
  return lenh;
}
